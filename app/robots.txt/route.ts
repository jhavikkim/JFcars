import { storefrontOrigin } from '@/lib/site-origin';

export function GET(request: Request) {
  return new Response(
    `User-agent: *\nDisallow: /api/auth\nDisallow: /api/admin\nDisallow: /api/account\nDisallow: /api/session\nDisallow: /reset-password\nDisallow: /analytics/\n\nSitemap: ${storefrontOrigin(request.headers)}/sitemap.xml\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}
