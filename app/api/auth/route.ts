import {
  createAuthSession,
  createEmailVerificationToken,
  createPasswordResetToken,
  destroyAuthSession,
  hashPassword,
  isConfiguredAdminEmail,
  normalizeAuthEmail,
  resetPassword,
  verifyPassword,
} from '@/lib/auth';
import { env } from 'cloudflare:workers';
import {
  emailLanguage,
  sendPasswordResetEmail,
  sendVerificationEmail,
  type EmailLanguage,
} from '@/lib/email';
import { ensureDatabase, json, sameOrigin } from '@/lib/site-db';
import { readJsonObject } from '@/lib/request-body';
import { rateLimitClientIp } from '@/lib/client-ip';
import { normalizePhoneNumber } from '@/lib/contact';

export const dynamic = 'force-dynamic';

const encoder = new TextEncoder();

type AuthEnvironment = {
  JFCARS_ADMIN_EMAILS?: string;
  JFCARS_CLIENT_IP_SOURCE?: string;
};

function safeName(value: unknown) {
  return Array.from(typeof value === 'string' ? value : '')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100);
}

async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes))
    .slice(0, 16)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function rateLimited(
  db: D1Database,
  request: Request,
  action: string,
  identity: string,
  limit: number,
) {
  const ip = rateLimitClientIp(request.headers, (env as AuthEnvironment).JFCARS_CLIENT_IP_SOURCE);
  const key = `auth:${action}:${await digest(`${ip}:${identity}`)}`;
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % 3600);
  await db
    .prepare(
      `INSERT INTO request_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT(key) DO UPDATE SET
       window_start = CASE WHEN window_start = excluded.window_start
                           THEN window_start ELSE excluded.window_start END,
       count = CASE WHEN window_start = excluded.window_start
                    THEN count + 1 ELSE 1 END`,
    )
    .bind(key, windowStart)
    .run();
  const row = await db
    .prepare(`SELECT count FROM request_limits WHERE key = ?`)
    .bind(key)
    .first<{ count: number }>();
  return Number(row?.count || 0) > limit;
}

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: 'Request origin is not allowed' }, { status: 403 });
  const parsed = await readJsonObject(request, 20_000);
  if (!parsed.ok)
    return json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.value;
  const action = typeof body.action === 'string' ? body.action : '';

  try {
    const db = await ensureDatabase();
    if (action === 'signout') {
      const cookie = await destroyAuthSession(db, request);
      return json(
        { ok: true },
        { headers: { 'set-cookie': cookie }, status: 200 },
      );
    }

    if (action === 'request-password-reset') {
      const email = normalizeAuthEmail(body.email);
      if (!email) return json({ error: 'Enter a valid email.' }, { status: 400 });
      if (
        !(await rateLimited(db, request, action, 'all', 15)) &&
        !(await rateLimited(db, request, action, email, 3))
      ) {
        const account = await db.prepare(`SELECT id FROM auth_users
          WHERE email = ? AND disabled = 0 AND email_verified_at IS NOT NULL`)
          .bind(email).first<{ id: string }>();
        if (account) {
          try {
            const token = await createPasswordResetToken(db, account.id);
            await sendPasswordResetEmail(email, token, emailLanguage(body.language));
          } catch {
            console.error('JFcars password reset email could not be delivered');
          }
        }
      }
      return json({ ok: true });
    }

    if (action === 'reset-password') {
      const password = typeof body.password === 'string' ? body.password : '';
      const token = typeof body.token === 'string' ? body.token : '';
      if (await rateLimited(db, request, action, 'all', 20))
        return json({ error: 'Too many attempts.' }, { status: 429 });
      if (password.length < 10 || password.length > 128 || !(await resetPassword(db, token, password)))
        return json({ error: 'Invalid or expired reset link.' }, { status: 400 });
      const cookie = await destroyAuthSession(db, request);
      return json({ ok: true }, { headers: { 'set-cookie': cookie } });
    }

    if (
      action !== 'signin' &&
      action !== 'signup' &&
      action !== 'resend-verification'
    )
      return json({ error: 'Unknown authentication action' }, { status: 400 });

    const email = normalizeAuthEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || password.length < 10 || password.length > 128)
      return json(
        { error: 'Enter a valid email and a password of 10–128 characters.' },
        { status: 400 },
      );
    const limit = action === 'signin' ? 20 : 5;
    if (await rateLimited(db, request, action, email, limit))
      return json(
        { error: 'Too many attempts. Please try again later.' },
        { status: 429 },
      );

    if (action === 'signup') {
      const name = safeName(body.name);
      const suppliedPhone =
        typeof body.phone === 'string' ? body.phone.trim() : '';
      const phone =
        suppliedPhone.length <= 40 ? normalizePhoneNumber(suppliedPhone) : '';
      if (suppliedPhone && !phone)
        return json(
          { code: 'invalid_phone', error: 'Enter a valid phone number.' },
          { status: 400 },
        );
      const language = (
        body.language === 'fr' ||
        body.language === 'es' ||
        body.language === 'pt'
          ? body.language
          : 'en'
      ) as EmailLanguage;
      if (name.length < 2)
        return json({ error: 'Enter your full name.' }, { status: 400 });
      const existing = await db
        .prepare(`SELECT id FROM auth_users WHERE email = ?`)
        .bind(email)
        .first<{ id: string }>();
      if (existing)
        return json(
          { error: 'An account already exists for this email.' },
          { status: 409 },
        );
      const userId = crypto.randomUUID();
      const passwordRecord = await hashPassword(password);
      await db.batch([
        db
          .prepare(
            `INSERT INTO auth_users
             (id, email, name, password_hash, password_salt,
              password_iterations, role, disabled, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'user', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          )
          .bind(
            userId,
            email,
            name,
            passwordRecord.hash,
            passwordRecord.salt,
            passwordRecord.iterations,
          ),
        db
          .prepare(
            `INSERT INTO user_profiles
             (user_id, name, phone, preferred_language, preferred_currency, updated_at)
             VALUES (?, ?, ?, ?, 'XAF', CURRENT_TIMESTAMP)`,
          )
          .bind(userId, name, phone, language),
      ]);
      const token = await createEmailVerificationToken(db, userId);
      try {
        await sendVerificationEmail({ to: email, name, token, language });
      } catch (error) {
        await db.batch([
          db
            .prepare(`DELETE FROM email_verification_tokens WHERE user_id = ?`)
            .bind(userId),
          db
            .prepare(`DELETE FROM user_profiles WHERE user_id = ?`)
            .bind(userId),
          db.prepare(`DELETE FROM auth_users WHERE id = ?`).bind(userId),
        ]);
        throw error;
      }
      return json(
        { ok: true, verificationRequired: true },
        { status: 201 },
      );
    }

    const user = await db
      .prepare(
        `SELECT id, email, name, password_hash, password_salt,
                password_iterations, role, disabled, email_verified_at
         FROM auth_users WHERE email = ?`,
      )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        password_hash: string;
        password_salt: string;
        password_iterations: number;
        role: 'user' | 'admin';
        disabled: number;
        email_verified_at: string | null;
      }>();
    let valid = false;
    if (user)
      valid = await verifyPassword(
        password,
        user.password_salt,
        user.password_hash,
        user.password_iterations,
      );
    else await hashPassword(password);
    if (!user || !valid || user.disabled)
      return json(
        { error: 'Email or password is incorrect.' },
        { status: 401 },
      );
    if (!user.email_verified_at) {
      if (action === 'resend-verification') {
        const language = (
          body.language === 'fr' ||
          body.language === 'es' ||
          body.language === 'pt'
            ? body.language
            : 'en'
        ) as EmailLanguage;
        const token = await createEmailVerificationToken(db, user.id);
        await sendVerificationEmail({
          to: user.email,
          name: user.name,
          token,
          language,
        });
        return json({ ok: true, verificationRequired: true }, { status: 200 });
      }
      return json(
        {
          error: 'Verify your email before signing in.',
          code: 'email_unverified',
        },
        { status: 403 },
      );
    }
    if (action === 'resend-verification')
      return json({ ok: true, alreadyVerified: true }, { status: 200 });
    const configuredAdmin = isConfiguredAdminEmail(
        user.email,
        (env as AuthEnvironment).JFCARS_ADMIN_EMAILS,
      );
    const updated = await db
      .prepare(
        `UPDATE auth_users
         SET role = CASE WHEN ? THEN 'admin' ELSE role END,
             last_login_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND disabled = 0 AND password_hash = ?
         RETURNING role`,
      )
      .bind(configuredAdmin ? 1 : 0, user.id, user.password_hash)
      .first<{ role: 'user' | 'admin' }>();
    if (!updated) return json({ error: 'Sign in again.' }, { status: 401 });
    const cookie = await createAuthSession(db, request, user.id, user.password_hash);
    if (!cookie) return json({ error: 'Sign in again.' }, { status: 401 });
    return json(
      {
        ok: true,
        user: { name: user.name, email: user.email, role: updated.role },
      },
      { headers: { 'set-cookie': cookie }, status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (action === 'signup' && /unique|constraint/i.test(message))
      return json(
        { error: 'An account already exists for this email.' },
        { status: 409 },
      );
    if (
      (action === 'signup' || action === 'resend-verification') &&
      /^Email delivery (?:is not configured|failed)/i.test(message)
    ) {
      console.error('JFcars verification email delivery failed', error);
      return json(
        {
          error: 'Verification email service unavailable',
          code: 'email_delivery_unavailable',
        },
        { status: 503 },
      );
    }
    console.error('JFcars authentication operation failed', error);
    return json(
      { error: 'Authentication service unavailable' },
      { status: 503 },
    );
  }
}
