import { carPagePath } from '@/lib/car-links';
import { publicSiteUrl } from '@/lib/email';
import { publicListingCondition } from '@/lib/listing-store';
import { ensureDatabase } from '@/lib/site-db';

const publicPages = [
  '/',
  '/policies/terms',
  '/policies/privacy',
  '/?mode=rent',
  '/?mode=parts',
  '/?view=about',
  '/?view=contact',
  '/?view=gallery',
  '/?view=ebuy',
];

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await ensureDatabase();
    const { results } = await db
      .prepare(`SELECT id FROM vehicles
      WHERE available = 1 AND sample = 0 AND ${publicListingCondition}
      ORDER BY id LIMIT ?`)
      .bind(50_000 - publicPages.length)
      .all<{ id: number }>();
    const origin = publicSiteUrl();
    const paths = [
      ...publicPages,
      ...results.map(({ id }) => carPagePath(id, 'en')),
    ];
    const entries = paths
      .map((path) => {
        const url = new URL(path, origin).href
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;');
        return `  <url><loc>${url}</loc></url>`;
      })
      .join('\n');
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`,
      {
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      },
    );
  } catch {
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
