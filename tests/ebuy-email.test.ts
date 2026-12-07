import assert from 'node:assert/strict';
import test from 'node:test';
import { ebuyCustomerEmail } from '../lib/ebuy-email';

void test('eBuy quote emails localize the status, amount and customs message', () => {
  const origin = 'https://jfcars.example';
  const message = ebuyCustomerEmail({
    product: 'QA Part',
    status: 'quoted',
    quoteTotal: 7500,
    lang: 'fr',
    origin,
  });
  assert.equal(message.subject, 'Votre demande eBuy JFcars · Devis disponible');
  assert.match(message.text, /Produits et transport.*XAF/);
  assert.match(message.text, /frais de douane/);
  assert.match(message.text, /https:\/\/jfcars\.example\/\?view=ebuy&lang=fr$/);
  assert.doesNotMatch(message.text, /\bquoted\b/);

  const unavailable = ebuyCustomerEmail({
    product: 'QA Part',
    status: 'unavailable',
    lang: 'pt',
    origin,
  });
  assert.match(unavailable.subject, /Produto indisponível/);
  assert.doesNotMatch(unavailable.text, /XAF/);
});
