import { publicSiteUrl } from '@/lib/email';

export function GET() {
  return new Response(
    `User-agent: *\nDisallow: /api/auth\nDisallow: /api/admin\nDisallow: /api/account\nDisallow: /api/session\nDisallow: /reset-password\nDisallow: /analytics/\n\nSitemap: ${publicSiteUrl()}/sitemap.xml\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}
