import type { Lang } from './marketplace/types';

export function carPagePath(id: number, lang: Lang) {
  return `/cars/${id}${lang === 'en' ? '' : `?lang=${lang}`}`;
}
