import type { Lang } from './marketplace/types';

export const carPageLanguages = [
  'en',
  'fr',
  'es',
  'pt',
] as const satisfies readonly Lang[];

export function carPagePath(id: number, lang: Lang) {
  return `/cars/${id}${lang === 'en' ? '' : `?lang=${lang}`}`;
}

export function carPageAlternates(id: number, origin: string) {
  const urls = carPageLanguages.map(
    (lang) => [lang, new URL(carPagePath(id, lang), origin).href] as const,
  );
  return Object.fromEntries([...urls, ['x-default', urls[0][1]]]);
}
