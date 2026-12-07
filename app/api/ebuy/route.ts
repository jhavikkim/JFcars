import {
  adminTransitions,
  deliveryQuote,
  ebuyPageSize,
  ebuyStatuses,
  sourceCurrencies,
  sourceMarkets,
  type EBuyQueue,
  urgencies,
  type EBuyRequest,
  type EBuyPage,
} from '@/lib/ebuy';
import { readEBuyPlatforms } from '@/lib/ebuy-platform-store';
import { platformProductUrl, platformUnavailable } from '@/lib/ebuy-platforms';
import { ensureDatabase, json, requestUser, sameOrigin } from '@/lib/site-db';
import {
  emailLanguage,
  notifyCustomer,
  notifyEBuyTeam,
  publicSiteUrl,
} from '@/lib/email';
import { ebuyCustomerEmail } from '@/lib/ebuy-email';
import { readJsonObject } from '@/lib/request-body';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const admin = params.get('admin') === '1';
  if (admin && user.role !== 'admin')
    return json({ error: 'Admin access required' }, { status: 403 });
  const page = params.get('page') ?? '1';
  const offset = (Number(page) - 1) * ebuyPageSize;
  if (!/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(offset))
    return json({ error: 'Invalid page number' }, { status: 400 });
  const db = await ensureDatabase();
  const filters: string[] = [];
  const values: string[] = [];
  if (admin) {
    const status = params.get('status') || '';
    const market = params.get('market') || '';
    const platform = params.get('platform') || '';
    const search = params.get('q')?.trim() || '';
    if (
      (status &&
        status !== 'overdue' &&
        !ebuyStatuses.some((value) => value === status)) ||
      (market && !sourceMarkets.some((value) => value === market)) ||
      search.length > 150 ||
      platform.length > 36
    )
      return json({ error: 'Invalid request filter' }, { status: 400 });
    if (status === 'overdue') {
      filters.push(
        "r.status = 'submitted' AND r.created_at <= datetime('now', '-1 day')",
      );
    } else if (status) {
      filters.push('r.status = ?');
      values.push(status);
    }
    if (market) {
      filters.push('r.source_market = ?');
      values.push(market);
    }
    if (platform) {
      if (platform === 'legacy') filters.push('r.platform_id IS NULL');
      else {
        filters.push('r.platform_id = ?');
        values.push(platform);
      }
    }
    if (search) {
      filters.push(`(instr(lower(r.product_name), lower(?)) OR instr(lower(u.email), lower(?))
        OR instr(lower(r.destination), lower(?)) OR r.id = ?)`);
      values.push(search, search, search, search);
    }
  } else {
    filters.push('r.user_id = ?');
    values.push(user.id);
  }

  const adminFields = `, u.email AS customer_email,
    (r.status = 'submitted' AND r.created_at <= datetime('now', '-1 day')) AS overdue`;
  const query = db.prepare(`SELECT r.*${admin ? adminFields : ''}
    FROM ebuy_requests r JOIN auth_users u ON u.id = r.user_id
    ${filters.length ? 'WHERE ' + filters.join(' AND ') : ''}
    ORDER BY ${admin ? "CASE WHEN r.status = 'submitted' THEN 0 ELSE 1 END, CASE WHEN r.status = 'submitted' THEN r.created_at END ASC," : ''}
      r.created_at DESC, r.id LIMIT ? OFFSET ?`);
  const [result, queue] = await Promise.all([
    query.bind(...values, ebuyPageSize + 1, offset).all<EBuyRequest>(),
    admin
      ? db
          .prepare(`SELECT
      COUNT(CASE WHEN status = 'submitted' THEN 1 END) AS awaiting_review,
      COUNT(CASE WHEN status = 'submitted' AND created_at <= datetime('now', '-1 day') THEN 1 END) AS overdue,
      COUNT(CASE WHEN status = 'quoted' THEN 1 END) AS awaiting_customer,
      COUNT(CASE WHEN status = 'approved' THEN 1 END) AS to_purchase,
      COUNT(CASE WHEN status IN ('purchased', 'shipped') THEN 1 END) AS in_fulfillment
      FROM ebuy_requests`)
          .first<EBuyQueue>()
      : null,
  ]);
  const rows = result.results.slice(0, ebuyPageSize);
  if (!rows.length)
    return json({
      requests: [],
      hasNextPage: false,
      queue: queue ?? undefined,
    } satisfies EBuyPage);
  const ids = rows.map(({ id }) => id);
  const history = await db
    .prepare(`SELECT request_id, status, details, created_at FROM ebuy_events
    WHERE request_id IN (${ids.map(() => '?').join(',')}) ORDER BY created_at, rowid`)
    .bind(...ids)
    .all<EBuyRequest['events'][number] & { request_id: string }>();
  return json({
    queue: queue ?? undefined,
    hasNextPage: result.results.length > ebuyPageSize,
    requests: rows.map((row) => ({
      ...row,
      events: history.results.filter((event) => event.request_id === row.id),
    })),
  } satisfies EBuyPage);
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
    const platformId = field('platformId', 36);
    const platform = (await readEBuyPlatforms(db)).find(
      (item) => item.id === platformId && item.enabled,
    );
    const url =
      platform &&
      platformProductUrl(field('productUrl', 2048), platform.domain);
    if (!platform || !url)
      return json({ error: platformUnavailable }, { status: 400 });
    const description = field('description', 2000);
    const currency = field('currency', 3);
    const destination = field('destination', 200);
    const urgency = field('urgency', 10);
    const amount = body.amount;
    if (
      !name ||
      !description ||
      !destination ||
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
        (id, user_id, product_name, product_url, description, source_market, platform_id, platform_name, source_amount, source_currency, destination, urgency, last_event_id)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM ebuy_requests WHERE user_id = ? AND created_at >= datetime('now', '-1 day')) < 20
          AND COALESCE((SELECT enabled = 1 AND domain = ? AND name = ? AND market = ?
            FROM ebuy_platforms WHERE id = ?), 1)`)
        .bind(
          id,
          user.id,
          name,
          url,
          description,
          platform.market,
          platform.id,
          platform.name,
          amount,
          currency,
          destination,
          urgency,
          eventId,
          user.id,
          platform.domain,
          platform.name,
          platform.market,
          platform.id,
        ),
      db
        .prepare(`INSERT INTO ebuy_events (id, request_id, status)
        SELECT ?, id, status FROM ebuy_requests WHERE id = ? AND last_event_id = ?`)
        .bind(eventId, id, eventId),
    ]);
    if (!created.meta.changes) {
      const current = (await readEBuyPlatforms(db)).find(
        (item) => item.id === platform.id,
      );
      if (
        !current?.enabled ||
        current.domain !== platform.domain ||
        current.name !== platform.name ||
        current.market !== platform.market
      )
        return json({ error: platformUnavailable }, { status: 400 });
      return json({ error: 'Daily request limit reached.' }, { status: 429 });
    }
    await notifyEBuyTeam(id, name, 'submitted');
    return json({ id }, { status: 201 });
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
    .prepare(`SELECT r.*, u.email AS customer_email, p.preferred_language AS customer_language
    FROM ebuy_requests r JOIN auth_users u ON u.id = r.user_id
    LEFT JOIN user_profiles p ON p.user_id = r.user_id
    WHERE r.id = ? AND (? = 1 OR r.user_id = ?)`)
    .bind(id, admin ? 1 : 0, user.id)
    .first<EBuyRequest & { customer_language: string | null }>();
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
  if (admin && current.customer_email) {
    const message = ebuyCustomerEmail({
      product: current.product_name,
      status,
      quoteTotal: quote?.total,
      lang: emailLanguage(current.customer_language),
      origin: publicSiteUrl(),
    });
    await notifyCustomer(current.customer_email, message.subject, message.text);
  } else if (!admin && (status === 'approved' || status === 'declined')) {
    await notifyEBuyTeam(id, current.product_name, status);
  }
  return json({ ok: true });
}
