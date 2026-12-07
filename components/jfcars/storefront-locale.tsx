'use client';

import { createContext, useContext } from 'react';
import type { StorefrontDictionary } from './locales';

export const StorefrontLocale = createContext<StorefrontDictionary | null>(
  null,
);

export function useStorefrontDictionary() {
  const dictionary = useContext(StorefrontLocale);
  if (!dictionary) throw new Error('Storefront translations are unavailable');
  return dictionary;
}
