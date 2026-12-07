import { carPageAlternates, carPageLanguages } from '@/lib/car-links';
import { storefrontOrigin } from '@/lib/site-origin';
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

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const db = await ensureDatabase();
    const { results } = await db
      .prepare(`SELECT id FROM vehicles
      WHERE available = 1 AND sample = 0 AND ${publicListingCondition}
      ORDER BY id LIMIT ?`)
      .bind(Math.floor((50_000 - publicPages.length) / carPageLanguages.length))
      .all<{ id: number }>();
    const origin = storefrontOrigin(request.headers);
    const entries = [
      ...publicPages.map(
        (path) =>
          `  <url><loc>${escapeXml(new URL(path, origin).href)}</loc></url>`,
      ),
      ...results.flatMap(({ id }) => {
        const urls = carPageAlternates(id, origin);
        const alternates = Object.entries(urls)
          .map(
            ([language, url]) =>
              `    <xhtml:link rel="alternate" hreflang="${language}" href="${escapeXml(url)}" />`,
          )
          .join('\n');
        return carPageLanguages.map(
          (language) =>
            `  <url>\n    <loc>${escapeXml(urls[language])}</loc>\n${alternates}\n  </url>`,
        );
      }),
    ];
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`,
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
