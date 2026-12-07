import { readJsonObject } from '@/lib/request-body';
import { sameOrigin } from '@/lib/site-db';

let reportMinute = 0;
let logged = 0;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const body = await readJsonObject(request, 8_192);
  if (!body.ok) return new Response(null, { status: body.status });
  const report = body.value['csp-report'];
  if (report && typeof report === 'object' && 'effective-directive' in report) {
    const directive = report['effective-directive'];
    if (typeof directive === 'string' && /^[a-z-]{3,45}$/.test(directive)) {
      const minute = Math.floor(Date.now() / 60_000);
      if (reportMinute !== minute) {
        reportMinute = minute;
        logged = 0;
      }
      if (logged < 20) {
        logged++;
        console.warn('JFcars report-only CSP violation', directive);
      }
    }
  }
  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
}
