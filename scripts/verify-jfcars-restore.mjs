import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';

const mode = process.argv[2];
assert.ok(mode === 'database' || mode === 'media');
const root =
  process.env.JFCARS_RESTORE_D1_DIR ||
  '/app/.wrangler/state/v3/d1/miniflare-D1DatabaseObject';
const candidates = readdirSync(root).filter((name) =>
  /^[a-f0-9]+\.sqlite$/.test(name),
);
let db;
for (const file of candidates) {
  const candidate = new DatabaseSync(`${root}/${file}`, { readOnly: true });
  const table = candidate
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'auth_users'",
    )
    .get();
  if (table) {
    assert.ok(!db, 'More than one JFcars database in archive');
    candidate.close();
    db = new DatabaseSync(`${root}/${file}`, { readOnly: mode === 'database' });
  } else {
    candidate.close();
  }
}
assert.ok(db, 'JFcars database missing from archive');
try {
  if (mode === 'database') {
    assert.deepEqual(
      db
        .prepare('PRAGMA quick_check')
        .all()
        .map((row) => row.quick_check),
      ['ok'],
    );
    for (const table of [
      'vehicles',
      'auth_users',
      'ebuy_requests',
      'gallery_items',
    ]) {
      const { total } = db
        .prepare(`SELECT COUNT(*) AS total FROM ${table}`)
        .get();
      console.log(`${table} restored rows: ${total}`);
    }
  } else {
    const sources = db
      .prepare(`SELECT image_url AS url FROM gallery_items
      WHERE image_url LIKE '/api/media?key=%'
      UNION SELECT hero_image_url FROM storefront_settings WHERE hero_image_url LIKE '/api/media?key=%'
      UNION SELECT hero_video_url FROM storefront_settings WHERE hero_video_url LIKE '/api/media?key=%'
      UNION SELECT url FROM vehicle_media WHERE url LIKE '/api/media?key=%'
      UNION SELECT url FROM sell_request_media WHERE url LIKE '/api/media?key=%'`)
      .all();
    if (sources.length > 0) {
      const userId = `restore-check-${randomBytes(16).toString('hex')}`;
      const token = randomBytes(32).toString('base64url');
      db.prepare(`INSERT INTO auth_users (id, email, name, role, password_hash, password_salt, password_iterations, email_verified_at)
        VALUES (?, ?, 'Restore check', 'admin', '', '', 1, CURRENT_TIMESTAMP)`).run(
        userId,
        `${userId}@example.invalid`,
      );
      try {
        db.prepare(
          'INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, unixepoch() + 3600)',
        ).run(createHash('sha256').update(token).digest('hex'), userId);
        for (const { url } of sources) {
          const media = new URL(url, 'http://127.0.0.1:3000');
          assert.equal(media.origin, 'http://127.0.0.1:3000');
          assert.equal(media.pathname, '/api/media');
          const response = await fetch(media, {
            headers: { cookie: `jfcars_session=${token}`, range: 'bytes=0-0' },
            signal: AbortSignal.timeout(5_000),
          });
          assert.equal(response.status, 206, 'Restored media cannot be read');
          assert.equal((await response.arrayBuffer()).byteLength, 1);
        }
      } finally {
        db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM auth_users WHERE id = ?').run(userId);
      }
    }
    console.log(
      `Verified ${sources.length} uploaded vehicle, gallery and hero media objects.`,
    );
  }
} finally {
  db.close();
}
