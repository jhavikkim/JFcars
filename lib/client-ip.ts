import { isIP } from 'node:net';

export function rateLimitClientIp(headers: Headers, source: unknown) {
  const header = source === 'nginx' ? 'x-real-ip' : 'cf-connecting-ip';
  const address = headers.get(header)?.trim() || '';
  return isIP(address) ? address.toLowerCase() : 'unknown';
}
