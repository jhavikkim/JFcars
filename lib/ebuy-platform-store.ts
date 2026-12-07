import { defaultEBuyPlatforms, type EBuyPlatform } from './ebuy-platforms';

type PlatformRow = Omit<EBuyPlatform, 'enabled'> & { enabled: number };

export async function readEBuyPlatforms(db: D1Database) {
  const { results } = await db
    .prepare(
      'SELECT id, name, market, domain, currency, enabled FROM ebuy_platforms',
    )
    .all<PlatformRow>();
  const platforms = new Map(
    defaultEBuyPlatforms.map((platform) => [platform.id, platform]),
  );
  for (const row of results)
    platforms.set(row.id, { ...row, enabled: row.enabled === 1 });
  return Array.from(platforms.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
