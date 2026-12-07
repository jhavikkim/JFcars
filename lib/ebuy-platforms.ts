import { sourceCurrencies, sourceMarkets } from './ebuy';

export type EBuyPlatform = {
  id: string;
  name: string;
  market: (typeof sourceMarkets)[number];
  domain: string;
  currency: (typeof sourceCurrencies)[number];
  enabled: boolean;
};

export const defaultEBuyPlatforms: readonly EBuyPlatform[] = [
  {
    id: 'amazon-fr',
    name: 'Amazon France',
    market: 'Europe',
    domain: 'amazon.fr',
    currency: 'EUR',
    enabled: true,
  },
  {
    id: 'fnac',
    name: 'Fnac',
    market: 'Europe',
    domain: 'fnac.com',
    currency: 'EUR',
    enabled: true,
  },
  {
    id: 'taobao',
    name: 'Taobao',
    market: 'China',
    domain: 'taobao.com',
    currency: 'CNY',
    enabled: true,
  },
  {
    id: 'jd-cn',
    name: 'JD.com China',
    market: 'China',
    domain: 'item.jd.com',
    currency: 'CNY',
    enabled: true,
  },
  {
    id: 'momo',
    name: 'momo',
    market: 'Taiwan',
    domain: 'momoshop.com.tw',
    currency: 'TWD',
    enabled: true,
  },
  {
    id: 'pchome',
    name: 'PChome 24h',
    market: 'Taiwan',
    domain: 'pchome.com.tw',
    currency: 'TWD',
    enabled: true,
  },
  {
    id: 'amazon-jp',
    name: 'Amazon Japan',
    market: 'Japan',
    domain: 'amazon.co.jp',
    currency: 'JPY',
    enabled: true,
  },
  {
    id: 'rakuten-jp',
    name: 'Rakuten Japan',
    market: 'Japan',
    domain: 'rakuten.co.jp',
    currency: 'JPY',
    enabled: true,
  },
];

export const sourceMarketNames = {
  Europe: { en: 'Europe', fr: 'Europe', es: 'Europa', pt: 'Europa' },
  China: { en: 'China', fr: 'Chine', es: 'China', pt: 'China' },
  Taiwan: { en: 'Taiwan', fr: 'Taïwan', es: 'Taiwán', pt: 'Taiwan' },
  Japan: { en: 'Japan', fr: 'Japon', es: 'Japón', pt: 'Japão' },
};

export function platformDomain(value: string) {
  const domain = value.trim().toLowerCase().replace(/\.$/, '');
  return domain.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/.test(
      domain,
    )
    ? domain
    : null;
}

export function platformProductUrl(value: string, domain: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, '');
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      (host === domain || host.endsWith('.' + domain))
    )
      return url.href;
  } catch {
    // The form asks for the original HTTPS product URL.
  }
  return null;
}

export const platformUnavailable =
  'The selected platform is unavailable or the product link does not match it.';
