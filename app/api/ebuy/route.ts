import {
  adminTransitions,
  deliveryQuote,
  ebuyStatuses,
  productUrl,
  sourceCurrencies,
  sourceMarkets,
  urgencies,
  type EBuyRequest,
} from '@/lib/ebuy';
import { ensureDatabase, json, requestUser, sameOrigin } from '@/lib/site-db';
import { notifyCustomer, notifyEBuyTeam, publicSiteUrl } from '@/lib/email';
import { readJsonObject } from '@/lib/request-body';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  const admin = new URL(request.url).searchParams.get('admin') === '1';
  if (admin && user.role !== 'admin')
    return json({ error: 'Admin access required' }, { status: 403 });
  const db = await ensureDatabase();
  const query =
    db.prepare(`SELECT r.*${admin ? ', u.email AS customer_email' : ''}
    FROM ebuy_requests r JOIN auth_users u ON u.id = r.user_id
    ${admin ? '' : 'WHERE r.user_id = ?'}
    ORDER BY ${admin ? "CASE WHEN r.status = 'submitted' THEN 0 ELSE 1 END, CASE WHEN r.status = 'submitted' THEN r.created_at END ASC," : ''}
      r.created_at DESC, r.id LIMIT 50`);
  const result = await (admin ? query : query.bind(user.id)).all<EBuyRequest>();
  if (!result.results.length) return json({ requests: [] });
  const ids = result.results.map(({ id }) => id);
  const history = await db
    .prepare(`SELECT request_id, status, details, created_at FROM ebuy_events
    WHERE request_id IN (${ids.map(() => '?').join(',')}) ORDER BY created_at, rowid`)
    .bind(...ids)
    .all<EBuyRequest['events'][number] & { request_id: string }>();
  return json({
    requests: result.results.map((row) => ({
      ...row,
      events: history.results.filter((event) => event.request_id === row.id),
    })),
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: 'Request origin is not allowed' }, { status: 403 });
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  const parsed = await readJsonObject(request, 15_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  const field = (key: string, max: number) =>
    typeof body[key] === 'string' && body[key].length <= max
      ? body[key].trim()
      : '';
  const db = await ensureDatabase();
  const eventId = crypto.randomUUID();
  if (body.action === 'submit') {
    const name = field('productName', 150);
    const url = productUrl(field('productUrl', 2048));
    const description = field('description', 2000);
    const market = field('market', 12);
    const currency = field('currency', 3);
    const destination = field('destination', 200);
    const urgency = field('urgency', 10);
    const amount = body.amount;
    if (
      !name ||
      !url ||
      !description ||
      !destination ||
      !sourceMarkets.some((value) => value === market) ||
      !sourceCurrencies.some((value) => value === currency) ||
      !urgencies.some((value) => value === urgency) ||
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1_000_000_000
    )
      return json(
        { error: 'Check the product link, price and destination.' },
        { status: 400 },
      );
    const id = crypto.randomUUID();
    const [created] = await db.batch([
      db
        .prepare(`INSERT INTO ebuy_requests
        (id, user_id, product_name, product_url, description, source_market, source_amount, source_currency, destination, urgency, last_event_id)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM ebuy_requests WHERE user_id = ? AND created_at >= datetime('now', '-1 day')) < 20`)
        .bind(
          id,
          user.id,
          name,
          url,
          description,
          market,
          amount,
          currency,
          destination,
          urgency,
          eventId,
          user.id,
        ),
      db
        .prepare(`INSERT INTO ebuy_events (id, request_id, status)
        SELECT ?, id, status FROM ebuy_requests WHERE id = ? AND last_event_id = ?`)
        .bind(eventId, id, eventId),
    ]);
    if (created.meta.changes) await notifyEBuyTeam(id, name);
    return created.meta.changes
      ? json({ id }, { status: 201 })
      : json({ error: 'Daily request limit reached.' }, { status: 429 });
  }

  const admin = body.action === 'staff-update';
  if (admin && user.role !== 'admin')
    return json({ error: 'Admin access required' }, { status: 403 });
  if (!admin && body.action !== 'decide')
    return json({ error: 'Invalid action' }, { status: 400 });
  const id = field('id', 36);
  const expectedEvent = field('eventId', 36);
  const status = ebuyStatuses.find((value) => value === body.status);
  if (!id || !expectedEvent || !status)
    return json({ error: 'Invalid update' }, { status: 400 });
  const current = await db
    .prepare(`SELECT r.*, u.email AS customer_email FROM ebuy_requests r
    JOIN auth_users u ON u.id = r.user_id WHERE r.id = ? AND (? = 1 OR r.user_id = ?)`)
    .bind(id, admin ? 1 : 0, user.id)
    .first<EBuyRequest>();
  if (!current) return json({ error: 'Request not found' }, { status: 404 });
  const permitted = admin
    ? adminTransitions[current.status]?.includes(status)
    : current.status === 'quoted' &&
      (status === 'approved' || status === 'declined');
  if (!permitted || current.last_event_id !== expectedEvent)
    return json(
      { error: 'This request has changed. Reload it before continuing.' },
      { status: 409 },
    );
  if (!admin && status === 'approved' && body.customsAccepted !== true)
    return json(
      {
        error:
          'Acknowledge responsibility for customs charges before approving.',
      },
      { status: 400 },
    );
  const quote =
    status === 'quoted' ? deliveryQuote(body.goodsXaf, body.shippingXaf) : null;
  const details =
    status === 'quoted' || status === 'unavailable'
      ? field('details', 2000)
      : current.quote_details;
  const tracking =
    status === 'shipped' ? field('tracking', 200) : current.tracking_reference;
  if (
    status === 'quoted' &&
    (!quote || !details || body.availabilityConfirmed !== true)
  )
    return json(
      {
        error:
          'Confirm availability and current price. Enter the goods price, shipping to destination, and estimated delivery.',
      },
      { status: 400 },
    );
  if (status === 'unavailable' && !details)
    return json(
      { error: 'Explain why the product is unavailable.' },
      { status: 400 },
    );
  if (status === 'shipped' && !tracking)
    return json({ error: 'Enter a tracking reference.' }, { status: 400 });
  const [updated] = await db.batch([
    db
      .prepare(`UPDATE ebuy_requests SET status = ?, quote_xaf = ?, goods_xaf = ?, shipping_xaf = ?, quote_details = ?,
      tracking_reference = ?, last_event_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND last_event_id = ? AND (? = 1 OR user_id = ?)`)
      .bind(
        status,
        quote?.total ?? current.quote_xaf,
        quote?.goods ?? current.goods_xaf,
        quote?.shipping ?? current.shipping_xaf,
        details,
        tracking,
        eventId,
        id,
        expectedEvent,
        admin ? 1 : 0,
        user.id,
      ),
    db
      .prepare(`INSERT INTO ebuy_events (id, request_id, status, details)
      SELECT ?, id, status, ? FROM ebuy_requests WHERE id = ? AND last_event_id = ?`)
      .bind(
        eventId,
        quote
          ? `Goods: ${quote.goods} XAF. Shipping: ${quote.shipping} XAF. Total: ${quote.total} XAF. Customs excluded. ${details}`
          : status === 'unavailable'
            ? details
            : status === 'shipped'
              ? tracking
              : status === 'approved'
                ? 'Customer accepted responsibility for customs charges.'
                : null,
        id,
        eventId,
      ),
  ]);
  if (!updated.meta.changes)
    return json(
      { error: 'Request changed. Reload and try again.' },
      { status: 409 },
    );
  if (admin && current.customer_email)
    await notifyCustomer(
      current.customer_email,
      'JFcars eBuy update',
      `${current.product_name}\n${status}\n${quote ? `Goods + shipping: ${quote.total} XAF. Customs charges are excluded and paid by the customer.\n` : ''}${publicSiteUrl()}/?view=ebuy`,
    );
  return json({ ok: true });
}
