import JFCarsApp from '@/components/jfcars/JFCarsApp';
import {
  ensureNormalizedData,
  readStorefrontPresentation,
  readVehicles,
} from '@/lib/marketplace-store';
import { ensureDatabase } from '@/lib/site-db';
import type { Car, StorefrontContent } from '@/lib/marketplace/types';
import { showSampleListings } from '@/lib/catalog';
import { pageLanguage } from '@/lib/page-language';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const language = pageLanguage((await searchParams).lang);
  const showSamples = showSampleListings();
  let initialStorefrontContent: StorefrontContent = {};
  let initialInventory: Car[] = [];
  try {
    const db = await ensureDatabase();
    await ensureNormalizedData(db);
    [initialStorefrontContent, initialInventory] = await Promise.all([
      readStorefrontPresentation(db),
      readVehicles(db, false, undefined, {
        limit: 24,
        includeSamples: showSamples,
      }),
    ]);
  } catch {
    // The marketplace API can still supply data after hydration.
  }
  return (
    <JFCarsApp
      initialLanguage={language}
      initialInventory={initialInventory}
      initialStorefrontContent={initialStorefrontContent}
      showSamples={showSamples}
    />
  );
}
