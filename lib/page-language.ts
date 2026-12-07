import type { Lang } from '@/lib/marketplace/types';

export const pageLanguageCookie = 'jfcars-language';

export const pageLanguageHeader = 'x-jfcars-page-language';

export function isPageLanguage(value: unknown): value is Lang {
  return value === 'en' || value === 'fr' || value === 'es' || value === 'pt';
}

export function pageLanguage(value: unknown): Lang {
  return isPageLanguage(value) ? value : 'en';
}
