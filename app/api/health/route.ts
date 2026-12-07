import { ensureDatabase, json } from '@/lib/site-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await ensureDatabase();
    await db.prepare('SELECT id FROM ebuy_requests LIMIT 1').first();
    return json({ status: 'ok' });
  } catch {
    return json({ status: 'unavailable' }, { status: 503 });
  }
}
