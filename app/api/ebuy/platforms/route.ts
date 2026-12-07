import { readEBuyPlatforms } from '@/lib/ebuy-platform-store';
import { platformDomain } from '@/lib/ebuy-platforms';
import { sourceCurrencies, sourceMarkets } from '@/lib/ebuy';
import { readJsonObject } from '@/lib/request-body';
import {
  ensureDatabase,
  isAdminRequest,
  json,
  sameOrigin,
} from '@/lib/site-db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const admin = new URL(request.url).searchParams.get('admin') === '1';
  if (admin && !(await isAdminRequest(request))) {
    return json({ error: 'Admin access required' }, { status: 403 });
  }
  const platforms = await readEBuyPlatforms(await ensureDatabase());
  return json({
    platforms: admin ? platforms : platforms.filter(({ enabled }) => enabled),
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || !(await isAdminRequest(request))) {
    return json({ error: 'Admin access required' }, { status: 403 });
  }
  const parsed = await readJsonObject(request, 4_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const { id, name, market, domain, currency, enabled } = parsed.value;
  const label = typeof name === 'string' ? name.trim() : '';
  const host = typeof domain === 'string' ? platformDomain(domain) : null;
  if (
    !label ||
    label.length > 80 ||
    !host ||
    !sourceMarkets.some((value) => value === market) ||
    !sourceCurrencies.some((value) => value === currency) ||
    typeof enabled !== 'boolean'
  ) {
    return json(
      {
        error:
          'Enter a platform name, market, currency and a domain such as example.com.',
      },
      { status: 400 },
    );
  }

  const db = await ensureDatabase();
  const platforms = await readEBuyPlatforms(db);
  if (id !== undefined && !platforms.some((platform) => platform.id === id)) {
    return json({ error: 'Platform not found.' }, { status: 404 });
  }
  const savedId = typeof id === 'string' ? id : crypto.randomUUID();
  await db
    .prepare(`INSERT INTO ebuy_platforms (id, name, market, domain, currency, enabled)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, market = excluded.market,
      domain = excluded.domain, currency = excluded.currency, enabled = excluded.enabled`)
    .bind(savedId, label, market, host, currency, enabled ? 1 : 0)
    .run();
  return json(
    { platforms: await readEBuyPlatforms(db) },
    { status: id ? 200 : 201 },
  );
}
