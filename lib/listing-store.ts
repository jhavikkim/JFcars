export const sellerListingForVehicle = `FROM sell_request_details AS detail
  JOIN sell_requests AS listing ON listing.id = detail.request_id
  WHERE detail.vehicle_id = vehicles.id AND listing.status = 'Accepted'`;

export const publicListingCondition = `vehicles.hidden = 0 AND NOT EXISTS (
  SELECT 1 ${sellerListingForVehicle}
  AND (listing.sold_at IS NOT NULL OR listing.expires_at <= CURRENT_TIMESTAMP)
)`;

export const reservedPrivateSlots = `SELECT COUNT(*) FROM sell_requests AS listing
  JOIN sell_request_details AS detail ON detail.request_id = listing.id
  WHERE listing.user_id = ? AND detail.seller_type = 'Private' AND (
    listing.status = 'Pending' OR (
      listing.status = 'Accepted' AND listing.sold_at IS NULL
      AND (listing.expires_at IS NULL OR listing.expires_at > CURRENT_TIMESTAMP)
      AND EXISTS (SELECT 1 FROM vehicles WHERE id = detail.vehicle_id AND hidden = 0 AND available = 1)
    )
  )`;

export async function recordListingEvent(
  db: D1Database,
  carId: number,
  event: 'view' | 'whatsapp',
) {
  await db
    .prepare(`INSERT INTO listing_daily_metrics (vehicle_id, day, views, whatsapp_clicks)
    SELECT id, date('now'), ?, ? FROM vehicles
    WHERE id = ? AND sample = 0 AND available = 1 AND ${publicListingCondition}
    ON CONFLICT(vehicle_id, day) DO UPDATE SET
      views = views + excluded.views, whatsapp_clicks = whatsapp_clicks + excluded.whatsapp_clicks`)
    .bind(Number(event === 'view'), Number(event === 'whatsapp'), carId)
    .run();
}

export async function readListingLaunchMetrics(db: D1Database) {
  const { results: totals } = await db
    .prepare(`SELECT
    COUNT(*) AS active_listings,
    COALESCE(SUM((SELECT SUM(views) FROM listing_daily_metrics WHERE vehicle_id = vehicles.id)), 0) AS views,
    COALESCE(SUM((SELECT SUM(whatsapp_clicks) FROM listing_daily_metrics WHERE vehicle_id = vehicles.id)), 0) AS whatsapp_clicks,
    COALESCE(SUM((SELECT COUNT(*) FROM seller_inquiries WHERE car_id = vehicles.id AND archived_at IS NULL)), 0) AS inquiries
    FROM vehicles WHERE sample = 0 AND available = 1 AND ${publicListingCondition}`)
    .all<{
      active_listings: number;
      views: number;
      whatsapp_clicks: number;
      inquiries: number;
    }>();
  const { results: cohorts } = await db
    .prepare(`SELECT
    strftime('%Y-%m', r.first_published_at) AS month,
    CASE WHEN d.origin = 'abroad' THEN 'Imports' ELSE COALESCE(d.country, 'Other') END AS market,
    COUNT(*) AS listings,
    SUM(EXISTS(
      SELECT 1 FROM seller_inquiries AS inquiry
      WHERE inquiry.car_id = d.vehicle_id AND inquiry.archived_at IS NULL
        AND (inquiry.user_id IS NULL OR inquiry.user_id IS NOT r.user_id)
        AND inquiry.created_at >= r.first_published_at
        AND inquiry.created_at < datetime(r.first_published_at, '+14 days')
    )) AS listings_with_inquiry
    FROM sell_requests AS r JOIN sell_request_details AS d ON d.request_id = r.id
    WHERE r.first_published_at >= date('now', 'start of month', '-6 months')
      AND date(r.first_published_at, 'start of month', '+1 month', '+14 days') <= date('now')
    GROUP BY month, market ORDER BY month DESC, market`)
    .all<{
      month: string;
      market: string;
      listings: number;
      listings_with_inquiry: number;
    }>();
  return { totals: totals[0], cohorts };
}

export type ListingLaunchMetrics = Awaited<
  ReturnType<typeof readListingLaunchMetrics>
>;
