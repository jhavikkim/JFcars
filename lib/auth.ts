import { isValidEmailAddress } from '@/lib/contact';

export type AuthRole = 'user' | 'admin';

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: AuthRole;
};

export const sessionCookieName = 'jfcars_session';
export const passwordIterations = 310_000;
const sessionLifetimeSeconds = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function normalizeAuthEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return isValidEmailAddress(email) ? email : '';
}

export function isConfiguredAdminEmail(
  email: string,
  configuredEmails: unknown,
) {
  const normalizedEmail = normalizeAuthEmail(email);
  if (!normalizedEmail || typeof configuredEmails !== 'string') return false;
  return configuredEmails
    .split(/[\s,]+/)
    .some((configured) => normalizeAuthEmail(configured) === normalizedEmail);
}

export async function hashPassword(password: string, suppliedSalt?: string) {
  const salt = suppliedSalt
    ? fromBase64Url(suppliedSalt)
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations: passwordIterations,
    },
    key,
    256,
  );
  return {
    hash: toBase64Url(new Uint8Array(bits)),
    salt: toBase64Url(salt),
    iterations: passwordIterations,
  };
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
  iterations: number,
) {
  if (iterations < 100_000 || iterations > 1_000_000) return false;
  let saltBytes: Uint8Array<ArrayBuffer>;
  let expectedBytes: Uint8Array<ArrayBuffer>;
  try {
    saltBytes = fromBase64Url(salt);
    expectedBytes = fromBase64Url(expectedHash);
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const actual = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: saltBytes,
        iterations,
      },
      key,
      expectedBytes.byteLength * 8,
    ),
  );
  if (actual.byteLength !== expectedBytes.byteLength) return false;
  let difference = 0;
  for (let index = 0; index < actual.byteLength; index += 1)
    difference |= actual[index] ^ expectedBytes[index];
  return difference === 0;
}

export async function hashOpaqueToken(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function createEmailVerificationToken(
  db: D1Database,
  userId: string,
) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await hashOpaqueToken(token);
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db
      .prepare(`DELETE FROM email_verification_tokens WHERE user_id = ?`)
      .bind(userId),
    db
      .prepare(`DELETE FROM email_verification_tokens WHERE expires_at <= ?`)
      .bind(now),
    db
      .prepare(
        `INSERT INTO email_verification_tokens
         (token_hash, user_id, expires_at) VALUES (?, ?, ?)`,
      )
      .bind(tokenHash, userId, now + 60 * 60),
  ]);
  return token;
}

export async function createPasswordResetToken(db: D1Database, userId: string) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await hashOpaqueToken(token);
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.prepare('DELETE FROM password_reset_tokens WHERE expires_at <= ?').bind(now),
    db.prepare(`INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET
      token_hash = excluded.token_hash, expires_at = excluded.expires_at`)
      .bind(userId, tokenHash, now + 30 * 60),
  ]);
  return token;
}

export async function resetPassword(db: D1Database, token: string, password: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const tokenHash = await hashOpaqueToken(token);
  const now = Math.floor(Date.now() / 1000);
  if (!(await db.prepare(accountSql).bind(tokenHash, now).first())) return false;
  const record = await hashPassword(password);
  const [updated] = await db.batch([
    db.prepare(`UPDATE auth_users SET password_hash = ?, password_salt = ?,
      password_iterations = ?, updated_at = CURRENT_TIMESTAMP WHERE id = (${accountSql})`)
      .bind(record.hash, record.salt, record.iterations, tokenHash, now),
    db.prepare(`DELETE FROM auth_sessions WHERE user_id = (${accountSql})`)
      .bind(tokenHash, now),
    db.prepare('DELETE FROM password_reset_tokens WHERE token_hash = ?').bind(tokenHash),
  ]);
  return updated.meta.changes === 1;
}

const accountSql = `SELECT t.user_id FROM password_reset_tokens t
  JOIN auth_users u ON u.id = t.user_id
  WHERE t.token_hash = ? AND t.expires_at > ?
    AND u.disabled = 0 AND u.email_verified_at IS NOT NULL`;

function cookies(request: Request) {
  const values = new Map<string, string>();
  for (const segment of (request.headers.get('cookie') || '').split(';')) {
    const separator = segment.indexOf('=');
    if (separator < 1) continue;
    const name = segment.slice(0, separator).trim();
    const value = segment.slice(separator + 1).trim();
    if (name) values.set(name, value);
  }
  return values;
}

function isSecureRequest(request: Request) {
  const forwarded = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  return forwarded === 'https' || new URL(request.url).protocol === 'https:';
}

function sessionCookie(request: Request, value: string, maxAge: number) {
  return [
    `${sessionCookieName}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    isSecureRequest(request) ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

export function clearAuthCookie(request: Request) {
  return sessionCookie(request, '', 0);
}

export async function authenticatedUserFromRequest(
  db: D1Database,
  request: Request,
) {
  const token = cookies(request).get(sessionCookieName);
  if (!token || token.length < 32 || token.length > 200) return null;
  const tokenHash = await hashOpaqueToken(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role
       FROM auth_sessions s
       JOIN auth_users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?
         AND u.disabled = 0 AND u.email_verified_at IS NOT NULL`,
    )
    .bind(tokenHash, now)
    .first<{ id: string; email: string; name: string; role: string }>();
  if (!row || (row.role !== 'user' && row.role !== 'admin')) return null;
  return { ...row, role: row.role as AuthRole } satisfies AuthenticatedUser;
}

export async function createAuthSession(
  db: D1Database,
  request: Request,
  userId: string,
  passwordHash: string,
) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await hashOpaqueToken(token);
  const now = Math.floor(Date.now() / 1000);
  const [, created] = await db.batch([
    db.prepare(`DELETE FROM auth_sessions WHERE expires_at <= ?`).bind(now),
    db
      .prepare(
        `INSERT INTO auth_sessions (token_hash, user_id, expires_at)
         SELECT ?, id, ? FROM auth_users WHERE id = ? AND password_hash = ?
         AND disabled = 0 AND email_verified_at IS NOT NULL`,
      )
      .bind(tokenHash, now + sessionLifetimeSeconds, userId, passwordHash),
  ]);
  return created.meta.changes
    ? sessionCookie(request, token, sessionLifetimeSeconds)
    : null;
}

export async function destroyAuthSession(db: D1Database, request: Request) {
  const token = cookies(request).get(sessionCookieName);
  if (token && token.length >= 32 && token.length <= 200) {
    const tokenHash = await hashOpaqueToken(token);
    await db
      .prepare(`DELETE FROM auth_sessions WHERE token_hash = ?`)
      .bind(tokenHash)
      .run();
  }
  return clearAuthCookie(request);
}
