import {
  fallbackExchangeRates,
  isExchangeRateSnapshot,
  parseFrankfurterRates,
  type ExchangeRateSnapshot,
} from '@/lib/exchange-rates';
import { ensureDatabase } from '@/lib/site-db';

export const dynamic = 'force-dynamic';

const providerUrl =
  'https://api.frankfurter.dev/v2/rates?base=EUR&quotes=XAF,USD,AOA';
const cacheTtlSeconds = 21_600;
const responseHeaders = {
  'Cache-Control':
    'public, max-age=300, s-maxage=21600, stale-while-revalidate=86400',
};
const fallbackResponseHeaders = {
  'Cache-Control': 'public, max-age=30, s-maxage=300',
};

let refresh: Promise<ExchangeRateSnapshot> | undefined;

async function fetchLiveRates() {
  const response = await fetch(providerUrl, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Frankfurter HTTP ${response.status}`);
  const snapshot = parseFrankfurterRates(await response.json());
  // Daily reference rates can legitimately span weekends and holidays.
  if (Date.parse(snapshot.asOf) < Date.now() - 10 * 86_400_000)
    throw new Error('Frankfurter returned old rates');
  return snapshot;
}

function ratesResponse(
  snapshot: ExchangeRateSnapshot,
  requireLive: boolean,
  fallback = false,
) {
  if (requireLive)
    return Response.json(snapshot, {
      status: snapshot.live ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  return Response.json(snapshot, {
    headers: fallback ? fallbackResponseHeaders : responseHeaders,
  });
}

export async function GET(request: Request) {
  const requireLive =
    new URL(request.url).searchParams.get('requireLive') === '1';
  let db: D1Database | undefined;
  let saved: ExchangeRateSnapshot | undefined;
  try {
    db = await ensureDatabase();
    const entry = await db
      .prepare(
        'SELECT snapshot, fetched_at FROM exchange_rate_cache WHERE id = 1',
      )
      .first<{ snapshot: string; fetched_at: number }>();
    if (entry) {
      const value: unknown = JSON.parse(entry.snapshot);
      if (isExchangeRateSnapshot(value)) saved = value;
      if (
        saved &&
        Date.now() - entry.fetched_at < cacheTtlSeconds * 1000 &&
        (!requireLive ||
          (saved.live &&
            Date.parse(saved.asOf) >= Date.now() - 10 * 86_400_000))
      )
        return ratesResponse(saved, requireLive);
    }
  } catch {
    console.warn('JFcars exchange-rate cache could not be read');
  }
  try {
    const snapshot = await (refresh ??= fetchLiveRates().finally(() => {
      refresh = undefined;
    }));
    try {
      await db
        ?.prepare(`INSERT INTO exchange_rate_cache (id, snapshot, fetched_at) VALUES (1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot, fetched_at = excluded.fetched_at`)
        .bind(JSON.stringify(snapshot), Date.now())
        .run();
    } catch {
      console.warn('JFcars exchange-rate cache could not be saved');
    }
    return ratesResponse(snapshot, requireLive);
  } catch (error) {
    console.warn('JFcars exchange-rate refresh failed', String(error));
    return ratesResponse(
      saved ? { ...saved, live: false } : fallbackExchangeRates(),
      requireLive,
      true,
    );
  }
}
