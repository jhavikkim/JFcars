import { vehicleImageLimit } from '@/lib/storefront-content';
import type { Car, Currency, Lang, UserAccount } from '@/lib/marketplace/types';
import {
  fallbackCurrencyRateDate,
  fallbackXafPerCurrency,
  type CurrencyRates,
} from '@/lib/exchange-rates';
import { brands, citiesByCountry } from './storefront-data';

export const canonicalBrandName = (make: string) =>
  make.toLowerCase().startsWith('mercedes') ? 'Mercedes' : make;
export const catalogBrands = (inventory: Car[]) => {
  const totals = new Map<string, number>();
  inventory
    .filter((car) => !car.hidden)
    .forEach((car) => {
      const name = canonicalBrandName(car.make);
      totals.set(name, (totals.get(name) || 0) + 1);
    });
  return Array.from(totals, ([name, count]) => ({
    name,
    count,
    slug:
      brands.find((brand) => brand.name === name)?.slug ||
      name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  })).sort((a, b) => a.name.localeCompare(b.name));
};
export const supportedCurrencies = ['XAF', 'USD', 'EUR', 'AOA'] as const;

// Canonical catalogue values remain in XAF. These verified reference rates
// keep the storefront usable whenever the live daily feed is unavailable.
export const xafPerCurrency = fallbackXafPerCurrency;

export const isCurrency = (value: unknown): value is Currency =>
  typeof value === 'string' && supportedCurrencies.includes(value as Currency);

export const localeFor = (lang: Lang) =>
  lang === 'fr'
    ? 'fr-FR'
    : lang === 'es'
      ? 'es-ES'
      : lang === 'pt'
        ? 'pt-AO'
        : 'en-US';

export const convertFromXaf = (
  amount: number,
  currency: Currency,
  rates: CurrencyRates = xafPerCurrency,
) => amount / rates[currency];

export const convertToXaf = (
  amount: number,
  currency: Currency,
  rates: CurrencyRates = xafPerCurrency,
) => Math.round(amount * rates[currency]);

export const currencyRateDate = fallbackCurrencyRateDate;

const currencyMarks: Record<Currency, string> = {
  XAF: 'FCFA',
  USD: 'US$',
  EUR: '€',
  AOA: 'Kz',
};

export const currencyLabel = (currency: Currency) =>
  `${currencyMarks[currency]} · ${currency}`;

const formatCurrencyParts = (
  amount: number,
  lang: Lang,
  currency: Currency,
  compact = false,
  rates: CurrencyRates = xafPerCurrency,
) =>
  new Intl.NumberFormat(localeFor(lang), {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact
      ? 1
      : currency === 'XAF' || currency === 'AOA'
        ? 0
        : 2,
  })
    .formatToParts(convertFromXaf(amount, currency, rates))
    .map((part) =>
      part.type === 'currency' ? currencyMarks[currency] : part.value,
    )
    .join('');

export const money = (
  n: number,
  lang: Lang,
  currency: Currency = 'XAF',
  rates: CurrencyRates = xafPerCurrency,
) => formatCurrencyParts(n, lang, currency, false, rates);

export const compactMoney = (
  n: number,
  lang: Lang,
  currency: Currency = 'XAF',
  rates: CurrencyRates = xafPerCurrency,
) => formatCurrencyParts(n, lang, currency, true, rates);
export const rentalRate = (car: Car) =>
  Math.max(0, Math.round(car.dailyRate || 0));
export const rentalDaysBetween = (start: string, end: string) => {
  const startTime = Date.parse(`${start}T00:00:00Z`);
  const endTime = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) return 0;
  return Math.ceil((endTime - startTime) / 86_400_000);
};
export const localize = (
  value: string | undefined,
  words: Record<string, string>,
) => (value ? words[value] || value : '—');
export const numberFor = (value: number, lang: Lang) =>
  new Intl.NumberFormat(localeFor(lang)).format(value);
export const carPlace = (car: Car, words: Record<string, string>) =>
  car.origin === 'abroad'
    ? localize(car.importRegion || car.location, words)
    : [localize(car.country, words), car.city || car.location]
        .filter((value) => value && value !== '—')
        .join(' · ');

export function vehicleMatchesQuery(
  car: Car,
  query: string,
  words: Record<string, string>,
  labels: { abroad: string; local: string },
) {
  const term = query.trim().toLowerCase();
  if (!term) return true;
  const terms = [
    car.country,
    car.importRegion,
    car.fuel,
    car.body,
    car.color,
    car.transmission,
    car.sellerType,
  ];
  return [
    car.make,
    car.model,
    car.location,
    car.city,
    ...terms,
    ...terms.map((term) => localize(term, words)),
    car.origin === 'abroad' ? labels.abroad : labels.local,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(term);
}
export const profileCompletion = (user: UserAccount | null) => {
  if (!user) return 0;
  const fields = [
    user.name,
    user.email,
    user.phone,
    user.country,
    user.city,
    user.preferredContact,
    user.preferredLanguage,
  ];
  return Math.round(
    (fields.filter((value) => String(value || '').trim()).length /
      fields.length) *
      100,
  );
};
export const countryForCity = (city: string) =>
  Object.entries(citiesByCountry).find(([, cities]) =>
    cities.includes(city),
  )?.[0];
export const formValue = (data: FormData, key: string, fallback = '') => {
  const value = data.get(key);
  return typeof value === 'string' && value ? value : fallback;
};
export const formImages = (data: FormData, main: string) =>
  Array.from(
    new Set([
      main,
      ...formValue(data, 'images')
        .split(/[\n,]/)
        .map((value) => value.trim())
        .filter(Boolean),
    ]),
  ).slice(0, vehicleImageLimit);
