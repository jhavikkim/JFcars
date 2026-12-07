import { env } from 'cloudflare:workers';
import { ensureDatabase, isAdminRequest, json, requestUser, sameOrigin } from '@/lib/site-db';
import { isConfiguredAdminEmail } from '@/lib/auth';
import { notifyCustomer, publicSiteUrl } from '@/lib/email';
import {
  acceptSellRequest,
  ensureNormalizedData,
  MarketplaceRevisionConflictError,
  readOrders,
} from '@/lib/marketplace-store';
import { readJsonObject } from '@/lib/request-body';
import {
  listingSalePrice,
  readListingLaunchMetrics,
  updateListingSale,
} from '@/lib/listing-store';
import { VEHICLE_SELLING_ENABLED } from '@/components/jfcars/config';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!(await isAdminRequest(request)))
    return json({ error: 'Admin authorization required' }, { status: 403 });
  try {
    const db = await ensureDatabase();
    await ensureNormalizedData(db);
    const view = new URL(request.url).searchParams.get('view');
    if (view === 'accounts') {
      const result = await db
        .prepare(`SELECT u.id, u.name, u.email, u.role, u.disabled, u.dealer_verified,
        u.email_verified_at, p.phone FROM auth_users u LEFT JOIN user_profiles p ON p.user_id = u.id
        ORDER BY u.email LIMIT 100`)
        .all();
      return json({ accounts: result.results });
    }
    if (view === 'listing-metrics')
      return json(await readListingLaunchMetrics(db));
    if (view === 'archive') {
      const result = await db
        .prepare(`SELECT id, part AS title, archived_at, 'part' AS kind
        FROM part_requests WHERE archived_at IS NOT NULL
        UNION ALL
        SELECT id, customer AS title, archived_at, 'inquiry' AS kind
        FROM seller_inquiries WHERE archived_at IS NOT NULL
        ORDER BY archived_at DESC LIMIT 100`)
        .all();
      return json({ archive: result.results });
    }
    return json({ orders: await readOrders(db) });
  } catch {
    return json({ error: 'Admin service unavailable' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Request origin is not allowed' }, { status: 403 });
  const actor = await requestUser(request);
  if (actor?.role !== 'admin')
    return json({ error: 'Admin authorization required' }, { status: 403 });
  const parsed = await readJsonObject(request, 20_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  const id = typeof body.id === 'string' ? body.id : '';
  const status = typeof body.status === 'string' ? body.status : '';
  const action = typeof body.action === 'string' ? body.action : 'order-status';
  if (!id) return json({ error: 'Missing record id' }, { status: 400 });
  if (!VEHICLE_SELLING_ENABLED && action.startsWith('sell-'))
    return json({ error: 'Vehicle selling is not available' }, { status: 403 });
  try {
    const db = await ensureDatabase();
    await ensureNormalizedData(db);
    if (action === 'dealer-verification') {
      if (typeof body.verified !== 'boolean')
        return json({ error: 'Invalid dealership status.' }, { status: 400 });
      const result = await db.prepare(`UPDATE auth_users SET dealer_verified = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND disabled = 0 AND email_verified_at IS NOT NULL`)
        .bind(Number(body.verified), id).run();
      return result.meta.changes
        ? json({ ok: true })
        : json({ error: 'Only verified, enabled accounts can be approved as dealers.' }, { status: 409 });
    }
    if (action === 'account-update') {
      const role = body.role;
      const disabled = body.disabled;
      if ((role !== 'user' && role !== 'admin') || typeof disabled !== 'boolean')
        return json({ error: 'Invalid account change.' }, { status: 400 });
      const account = await db.prepare('SELECT email FROM auth_users WHERE id = ?')
        .bind(id).first<{ email: string }>();
      if (!account) return json({ error: 'Account not found.' }, { status: 404 });
      const admins = (env as { JFCARS_ADMIN_EMAILS?: string }).JFCARS_ADMIN_EMAILS;
      if (id === actor.id || isConfiguredAdminEmail(account.email, admins))
        return json({ error: 'Your own account and server-managed administrators cannot be edited here.' }, { status: 409 });
      const [result] = await db.batch([
        db.prepare(`UPDATE auth_users SET role = ?, disabled = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND (? = 'user' OR email_verified_at IS NOT NULL)
          AND EXISTS (SELECT 1 FROM auth_users WHERE id = ? AND role = 'admin'
            AND disabled = 0 AND email_verified_at IS NOT NULL)`)
          .bind(role, disabled ? 1 : 0, id, role, actor.id),
        db.prepare(`DELETE FROM auth_sessions WHERE user_id = ? AND
          EXISTS (SELECT 1 FROM auth_users WHERE id = ? AND disabled = 1)`).bind(id, id),
      ]);
      if (!result.meta.changes)
        return json({ error: 'Only verified accounts can be promoted.' }, { status: 409 });
      return json({ ok: true });
    }
    if (action === 'order-status') {
      if (!['New', 'Contacted', 'Complete', 'Cancelled'].includes(status))
        return json({ error: 'Invalid order update' }, { status: 400 });
      const changed = await db
        .prepare(`UPDATE orders SET status = ? WHERE id = ? AND status <> ? RETURNING email`)
        .bind(status, id, status).first<{ email: string }>();
      if (changed)
        await notifyCustomer(changed.email, 'JFcars request update',
          `Request ${id}\nStatus: ${status}\nOpen your account for details: ${publicSiteUrl()}`);
      return json({ ok: true });
    }
    if (action === 'part-status') {
      if (!['Open', 'In progress', 'Complete'].includes(status))
        return json({ error: 'Invalid part request update' }, { status: 400 });
      await db
        .prepare(`UPDATE part_requests SET status = ? WHERE id = ?`)
        .bind(status, id)
        .run();
      return json({ ok: true });
    }
    if (action === 'part-archive' || action === 'inquiry-archive' ||
        action === 'part-restore' || action === 'inquiry-restore') {
      const table = action.startsWith('part-') ? 'part_requests' : 'seller_inquiries';
      const value = action.endsWith('-restore') ? 'NULL' : 'CURRENT_TIMESTAMP';
      const result = await db.prepare(`UPDATE ${table} SET archived_at = ${value} WHERE id = ?`)
        .bind(id).run();
      if (!result.meta.changes) return json({ error: 'Record not found.' }, { status: 404 });
      return json({ ok: true });
    }
    if (action === 'sell-reject') {
      const result = await db
        .prepare(
          `UPDATE sell_requests SET status = 'Rejected'
           WHERE id = ? AND status = 'Pending'`,
        )
        .bind(id)
        .run();
      if (!result.meta.changes)
        return json(
          { error: 'Seller request is unavailable' },
          { status: 404 },
        );
      return json({ ok: true });
    }
    if (action === 'sell-accept') {
      const accepted = await acceptSellRequest(
        db,
        id,
        body.detailsChecked === true,
      );
      if (!accepted)
        return json(
          { error: 'Seller request is unavailable' },
          { status: 404 },
        );
      return json({ ok: true, ...accepted });
    }
    if (
      action === 'sell-reserve' ||
      action === 'sell-release' ||
      action === 'sell-sold'
    ) {
      const saleAction =
        action === 'sell-reserve'
          ? 'reserve'
          : action === 'sell-release'
            ? 'release'
            : 'sold';
      const price = listingSalePrice(body.finalSalePriceXaf);
      if (saleAction === 'sold' && price === null)
        return json(
          { error: 'Enter the final sale price in XAF.' },
          { status: 400 },
        );
      return (await updateListingSale(db, id, null, saleAction, price))
        ? json({ ok: true })
        : json({ error: 'Listing cannot be updated.' }, { status: 409 });
    }
    return json({ error: 'Unknown admin action' }, { status: 400 });
  } catch (error) {
    if (error instanceof MarketplaceRevisionConflictError)
      return json(
        {
          error: 'Marketplace data changed. Reload before saving again.',
          currentRevision: error.currentRevision,
        },
        { status: 409 },
      );
    return json({ error: 'Admin service unavailable' }, { status: 503 });
  }
}
