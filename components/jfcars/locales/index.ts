import type { Lang } from '@/lib/marketplace/types';
import type english from './en';

export type StorefrontDictionary = typeof english;

const dictionaries = {
  en: () => import('./en'),
  fr: () => import('./fr'),
  es: () => import('./es'),
  pt: () => import('./pt'),
} satisfies Record<Lang, () => Promise<{ default: StorefrontDictionary }>>;

export async function loadDictionary(
  language: Lang,
): Promise<StorefrontDictionary> {
  return (await dictionaries[language]()).default;
}
