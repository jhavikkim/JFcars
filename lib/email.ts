import { env } from 'cloudflare:workers';
import { JFCARS_EMAILS } from '@/lib/brand';

export type EmailLanguage = 'en' | 'fr' | 'es' | 'pt';

type EmailEnvironment = {
  RESEND_API_KEY?: string;
  JFCARS_FROM_EMAIL?: string;
  JFCARS_REPLY_TO_EMAIL?: string;
  JFCARS_PUBLIC_URL?: string;
  JFCARS_SALES_EMAIL?: string;
};

type SendVerificationInput = {
  to: string;
  name: string;
  token: string;
  language: EmailLanguage;
};

const copy = {
  en: {
    subject: 'Verify your JFcars email',
    heading: 'Verify your email',
    greeting: (name: string) => `Hello ${name},`,
    body: 'Confirm this email address before signing in to your JFcars account.',
    action: 'Verify email',
    expiry: 'This secure link expires in 60 minutes. If you did not create this account, you can ignore this message.',
    parentBrand: 'JFcars is a Justandfun project.',
  },
  fr: {
    subject: 'Vérifiez votre adresse e-mail JFcars',
    heading: 'Vérifiez votre adresse e-mail',
    greeting: (name: string) => `Bonjour ${name},`,
    body: 'Confirmez cette adresse e-mail avant de vous connecter à votre compte JFcars.',
    action: 'Vérifier mon e-mail',
    expiry: 'Ce lien sécurisé expire dans 60 minutes. Si vous n’avez pas créé ce compte, ignorez ce message.',
    parentBrand: 'JFcars est un projet de Justandfun.',
  },
  es: {
    subject: 'Verifica tu correo de JFcars',
    heading: 'Verifica tu correo electrónico',
    greeting: (name: string) => `Hola ${name},`,
    body: 'Confirma esta dirección antes de iniciar sesión en tu cuenta de JFcars.',
    action: 'Verificar correo',
    expiry: 'Este enlace seguro caduca en 60 minutos. Si no creaste esta cuenta, puedes ignorar el mensaje.',
    parentBrand: 'JFcars es un proyecto de Justandfun.',
  },
  pt: {
    subject: 'Verifique o seu e-mail JFcars',
    heading: 'Verifique o seu e-mail',
    greeting: (name: string) => `Olá ${name},`,
    body: 'Confirme este endereço antes de iniciar sessão na sua conta JFcars.',
    action: 'Verificar e-mail',
    expiry: 'Este link seguro expira em 60 minutos. Se não criou esta conta, pode ignorar a mensagem.',
    parentBrand: 'A JFcars é um projeto Justandfun.',
  },
} satisfies Record<EmailLanguage, object>;

function escapeHtml(value: string) {
  return value.replace(
    /[&<>'"]/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;',
      })[character] || character,
  );
}

export function publicSiteUrl(environment = env as EmailEnvironment) {
  const fallback = 'https://jfcars.4rbl.com';
  try {
    const url = new URL(environment.JFCARS_PUBLIC_URL || fallback);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
      return fallback;
    return url.origin;
  } catch {
    return fallback;
  }
}

export function verificationEmailContent(
  input: SendVerificationInput,
  environment: EmailEnvironment = env as EmailEnvironment,
) {
  const language = copy[input.language] ? input.language : 'en';
  const text = copy[language];
  const verificationUrl = new URL('/api/auth/verify', publicSiteUrl(environment));
  verificationUrl.searchParams.set('token', input.token);
  verificationUrl.searchParams.set('lang', language);
  const verificationHref = verificationUrl.toString();
  const safeUrl = escapeHtml(verificationHref);
  return {
    subject: text.subject,
    verificationUrl: verificationHref,
    text: `${text.greeting(input.name)}\n\n${text.body}\n\n${verificationHref}\n\n${text.expiry}\n\n${text.parentBrand}`,
    html: `<!doctype html><html><body style="margin:0;background:#f7f2e8;color:#143d35;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;padding:40px 24px"><p style="font-size:25px;font-weight:800"><span style="color:#e45b2c">JF</span>cars<span style="color:#e3b632">.</span></p><div style="background:#fff;border:1px solid #dce4df;border-radius:16px;padding:32px"><h1 style="font-family:Georgia,serif;font-size:32px">${escapeHtml(text.heading)}</h1><p>${escapeHtml(text.greeting(input.name))}</p><p style="line-height:1.6">${escapeHtml(text.body)}</p><p style="margin:28px 0"><a href="${safeUrl}" style="background:#1e7356;color:#fff;text-decoration:none;padding:14px 22px;border-radius:9px;font-weight:700">${escapeHtml(text.action)}</a></p><p style="color:#64756f;font-size:13px;line-height:1.5">${escapeHtml(text.expiry)}</p></div><p style="margin:18px 0 0;color:#64756f;font-size:12px;text-align:center">${escapeHtml(text.parentBrand)}</p></div></body></html>`,
  };
}

export async function sendVerificationEmail(
  input: SendVerificationInput,
  fetcher: typeof fetch = fetch,
  environment: EmailEnvironment = env as EmailEnvironment,
) {
  return sendTransactionalEmail(input.to, verificationEmailContent(input, environment), fetcher, environment);
}

export function emailLanguage(value: unknown): EmailLanguage {
  return value === 'fr' || value === 'es' || value === 'pt' ? value : 'en';
}

export async function sendPasswordResetEmail(to: string, token: string, lang: EmailLanguage) {
  const url = new URL('/reset-password', publicSiteUrl());
  url.hash = new URLSearchParams({ token, lang }).toString();
  const [subject, instructions] = {
    en: ['Reset your JFcars password', 'Open this link within 30 minutes. If you didn’t request a password reset, ignore this email.'],
    fr: ['Réinitialisez votre mot de passe JFcars', 'Ouvrez ce lien dans les 30 minutes. Si vous n’avez rien demandé, ignorez ce message.'],
    es: ['Restablece tu contraseña de JFcars', 'Abre este enlace en 30 minutos. Si no solicitaste el cambio, ignora este correo.'],
    pt: ['Redefina a sua palavra-passe JFcars', 'Abra este link em 30 minutos. Se não pediu a alteração, ignore este e-mail.'],
  }[lang];
  await sendTransactionalEmail(to, { subject, text: `${instructions}\n\n${url}` });
}

export async function sendTransactionalEmail(
  to: string,
  content: { subject: string; text: string; html?: string },
  fetcher: typeof fetch = fetch,
  environment: EmailEnvironment = env as EmailEnvironment,
) {
  const apiKey = environment.RESEND_API_KEY?.trim();
  const from = environment.JFCARS_FROM_EMAIL?.trim();
  const replyTo =
    environment.JFCARS_REPLY_TO_EMAIL?.trim() || JFCARS_EMAILS.contact;
  if (!apiKey || !from)
    throw new Error('Email delivery is not configured on this server.');
  let response: Response;
  try {
    response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        from,
        reply_to: replyTo,
        to: [to],
        ...content,
      }),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Email delivery failed (network): ${detail}`, {
      cause: error,
    });
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Email delivery failed (${response.status}): ${detail}`);
  }
}

export async function notifyCustomer(to: string, subject: string, text: string) {
  try {
    await sendTransactionalEmail(to, { subject, text });
  } catch {
    console.error('JFcars transactional notification could not be delivered');
  }
}

export async function notifyEBuyTeam(id: string, productName: string, status: 'submitted' | 'approved' | 'declined') {
  const to = (env as EmailEnvironment).JFCARS_SALES_EMAIL?.trim() || JFCARS_EMAILS.sales;
  const [subject, action] = {
    submitted: ['New JFcars eBuy request', 'Check availability and the current price within 24 hours.'],
    approved: ['JFcars eBuy quote approved', 'The customer approved the quote and acknowledged responsibility for customs charges.'],
    declined: ['JFcars eBuy quote declined', 'The customer declined the quote.'],
  }[status];
  await notifyCustomer(to, subject, `${productName}\nRequest: ${id}\n${action}\n\nOpen Admin → eBuy at ${publicSiteUrl()}`);
}
