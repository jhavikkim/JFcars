import type { EBuyStatus } from './ebuy';
import { statusCopy } from './ebuy-status-copy';
import type { Lang } from './marketplace/types';

const copy = {
  en: {
    subject: 'Your JFcars eBuy request',
    total: 'Goods and shipping',
    customs: 'Customs charges are separate and payable by you.',
    view: 'View your eBuy request',
  },
  fr: {
    subject: 'Votre demande eBuy JFcars',
    total: 'Produits et transport',
    customs: 'Les frais de douane sont séparés et restent à votre charge.',
    view: 'Consulter votre demande eBuy',
  },
  es: {
    subject: 'Tu solicitud eBuy de JFcars',
    total: 'Productos y transporte',
    customs:
      'Los gastos de aduana se cobran por separado y corren por tu cuenta.',
    view: 'Consultar tu solicitud eBuy',
  },
  pt: {
    subject: 'O seu pedido eBuy da JFcars',
    total: 'Produtos e transporte',
    customs:
      'As despesas alfandegárias são cobradas à parte e ficam a seu cargo.',
    view: 'Consultar o seu pedido eBuy',
  },
} satisfies Record<Lang, object>;

export function ebuyCustomerEmail({
  product,
  status,
  quoteTotal,
  lang,
  origin,
}: {
  product: string;
  status: EBuyStatus;
  quoteTotal?: number;
  lang: Lang;
  origin: string;
}) {
  const labels = copy[lang];
  const statusLabel = statusCopy[status][lang];
  const url = new URL('/', origin);
  url.searchParams.set('view', 'ebuy');
  url.searchParams.set('lang', lang);
  const message = [product, statusLabel];
  if (quoteTotal !== undefined) {
    const amount = new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'XAF',
      currencyDisplay: 'code',
    }).format(quoteTotal);
    message.push('', `${labels.total} · ${amount}`, labels.customs);
  }
  message.push('', labels.view, url.href);
  return {
    subject: `${labels.subject} · ${statusLabel}`,
    text: message.join('\n'),
  };
}
