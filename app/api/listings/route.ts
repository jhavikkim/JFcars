import { VEHICLE_SELLING_ENABLED } from '@/components/jfcars/config';
import { listingDays, privateListingLimit } from '@/lib/listing-launch';
import {
  listingSalePrice,
  reservedPrivateSlots,
  updateListingSale,
} from '@/lib/listing-store';
import {
  ensureNormalizedData,
  readSellRequests,
} from '@/lib/marketplace-store';
import { readJsonObject } from '@/lib/request-body';
import { ensureDatabase, json, requestUser, sameOrigin } from '@/lib/site-db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  try {
    const db = await ensureDatabase();
    await ensureNormalizedData(db);
    const [listings, account] = await Promise.all([
      readSellRequests(db, { ownerId: user.id }),
      db
        .prepare('SELECT dealer_verified FROM auth_users WHERE id = ?')
        .bind(user.id)
        .first<{ dealer_verified: number }>(),
    ]);
    return json({
      dealer: Boolean(account?.dealer_verified),
      listings: listings.map(
        ({ chassisNumber: _chassis, sellerEmail: _email, ...item }) => item,
      ),
    });
  } catch {
    return json({ error: 'Listings are unavailable' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || !VEHICLE_SELLING_ENABLED)
    return json({ error: 'Request is not allowed' }, { status: 403 });
  const user = await requestUser(request);
  if (!user) return json({ error: 'Sign in required' }, { status: 401 });
  const parsed = await readJsonObject(request, 2_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const { action, id } = parsed.value;
  if (
    (action !== 'sold' &&
      action !== 'renew' &&
      action !== 'reserve' &&
      action !== 'release') ||
    typeof id !== 'string' ||
    id.length > 64
  )
    return json({ error: 'Invalid listing update' }, { status: 400 });
  try {
    const db = await ensureDatabase();
    let changed: boolean;
    if (action !== 'renew') {
      const price = listingSalePrice(parsed.value.finalSalePriceXaf);
      if (action === 'sold' && price === null)
        return json(
          { error: 'Enter the final sale price in XAF.' },
          { status: 400 },
        );
      changed = await updateListingSale(db, id, user.id, action, price);
    } else {
      const result = await db
        .prepare(`UPDATE sell_requests SET expires_at = datetime('now', ?)
          WHERE id = ? AND user_id = ? AND status = 'Accepted' AND sold_at IS NULL
          AND (expires_at IS NULL OR expires_at <= datetime('now', '+7 days'))
          AND EXISTS (SELECT 1 FROM sell_request_details AS d JOIN vehicles AS v
            ON v.id = d.vehicle_id WHERE d.request_id = sell_requests.id
            AND v.hidden = 0 AND v.available = 1
            AND ((d.seller_type = 'Dealer' AND EXISTS (
              SELECT 1 FROM auth_users WHERE id = ? AND dealer_verified = 1
            )) OR (d.seller_type = 'Private' AND (
              sell_requests.expires_at > CURRENT_TIMESTAMP OR
              (${reservedPrivateSlots}) < ?
            ))))`)
        .bind(
          `+${listingDays} days`,
          id,
          user.id,
          user.id,
          user.id,
          privateListingLimit,
        )
        .run();
      changed = Boolean(result.meta.changes);
    }
    return changed
      ? json({ ok: true })
      : json(
          { error: 'Listing cannot be updated', code: 'listing_unavailable' },
          { status: 409 },
        );
  } catch {
    return json({ error: 'Listings are unavailable' }, { status: 503 });
  }
}
