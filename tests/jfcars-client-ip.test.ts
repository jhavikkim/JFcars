import assert from 'node:assert/strict';
import test from 'node:test';
import { rateLimitClientIp } from '../lib/client-ip';

void test('only the configured client address is accepted for rate limiting', () => {
  const headers = new Headers({
    'x-real-ip': '2001:DB8::7',
    'cf-connecting-ip': '192.0.2.20',
    'x-forwarded-for': '198.51.100.1, 198.51.100.2',
  });
  assert.equal(rateLimitClientIp(headers, 'nginx'), '2001:db8::7');
  assert.equal(rateLimitClientIp(headers, undefined), '192.0.2.20');

  headers.delete('cf-connecting-ip');
  headers.set('x-real-ip', '192.0.2.20, 198.51.100.2');
  assert.equal(rateLimitClientIp(headers, 'nginx'), 'unknown');
  assert.equal(rateLimitClientIp(headers, undefined), 'unknown');
});
