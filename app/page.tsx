import JFCarsApp from '@/components/jfcars/JFCarsApp';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { loadDictionary } from '@/components/jfcars/locales';
import { vehicleMatchesQuery } from '@/components/jfcars/storefront-helpers';
import {
  ensureNormalizedData,
  readStorefrontPresentation,
  readVehicles,
} from '@/lib/marketplace-store';
import { ensureDatabase } from '@/lib/site-db';
import type { Car, StorefrontContent } from '@/lib/marketplace/types';
import { showSampleListings } from '@/lib/catalog';
import { pageLanguage, pageLanguageHeader } from '@/lib/page-language';
import {
  storefrontMode,
  storefrontPage,
  storefrontPath,
} from '@/lib/storefront-location';
import { publicSiteUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

type HomeProps = {
  searchParams: Promise<{
    lang?: string;
    q?: string;
    mode?: string;
    view?: string;
  }>;
};

export async function generateMetadata({
  searchParams,
}: HomeProps): Promise<Metadata> {
  const params = await searchParams;
  const path = storefrontPath(
    storefrontMode(params.mode),
    storefrontPage(params.view),
  );
  const origin = publicSiteUrl();
  const language = pageLanguage(params.lang);
  const canonical = new URL(path, origin);
  if (language !== 'en') canonical.searchParams.set('lang', language);
  return {
    alternates: {
      canonical,
      languages: Object.fromEntries(
        ['en', 'fr', 'es', 'pt', 'x-default'].map((lang) => {
          const url = new URL(path, origin);
          if (lang !== 'en' && lang !== 'x-default')
            url.searchParams.set('lang', lang);
          return [lang, url];
        }),
      ),
    },
  };
}

export default async function HomePage({ searchParams }: HomeProps) {
  const params = await searchParams;
  const language = pageLanguage(
    params.lang ?? (await headers()).get(pageLanguageHeader),
  );
  const dictionary = await loadDictionary(language);
  const mode = storefrontMode(params.mode);
  const page = storefrontPage(params.view);
  const query =
    typeof params.q === 'string' ? params.q.trim().slice(0, 160) : '';
  const showSamples = showSampleListings();
  let initialStorefrontContent: StorefrontContent = {};
  let initialInventory: Car[] = [];
  try {
    const db = await ensureDatabase();
    await ensureNormalizedData(db);
    [initialStorefrontContent, initialInventory] = await Promise.all([
      readStorefrontPresentation(db),
      page === 'market' && mode !== 'parts'
        ? readVehicles(
            db,
            false,
            undefined,
            query || mode === 'rent'
              ? undefined
              : {
                  limit: 24,
                  includeSamples: showSamples,
                },
          )
        : Promise.resolve([]),
    ]);
    if (query || mode === 'rent') {
      initialInventory = initialInventory
        .filter(
          (car) =>
            (showSamples || !car.sample) &&
            (mode !== 'rent' ||
              (car.origin !== 'abroad' &&
                car.rentable &&
                car.available !== false &&
                !car.listingReservedAt &&
                (car.dailyRate || 0) > 0)) &&
            vehicleMatchesQuery(
              car,
              query,
              dictionary.vocabulary,
              dictionary.marketCopy,
            ),
        )
        .slice(0, 24);
    }
  } catch {
    // The marketplace API can still supply data after hydration.
  }
  return (
    <JFCarsApp
      initialLanguage={language}
      initialDictionary={dictionary}
      initialQuery={query}
      initialMode={mode}
      initialPage={page}
      initialInventory={initialInventory}
      initialStorefrontContent={initialStorefrontContent}
      showSamples={showSamples}
    />
  );
}
