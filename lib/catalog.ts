import { env } from 'cloudflare:workers';
import { ensureNormalizedData, readVehicles } from '@/lib/marketplace-store';

export type ServerCatalogCar = {
  id: number;
  make: string;
  model: string;
  price: number;
  hidden?: boolean;
  available?: boolean;
  origin?: 'local' | 'abroad';
  city?: string;
  location?: string;
  rentable?: boolean;
  dailyRate?: number;
};

export async function loadServerCatalog(db: D1Database) {
  await ensureNormalizedData(db);
  const vehicles = await readVehicles(db, true);
  return showSampleListings() ? vehicles : vehicles.filter((vehicle) => !vehicle.sample);
}

export function showSampleListings() {
  return (env as { JFCARS_SHOW_SAMPLE_LISTINGS?: string }).JFCARS_SHOW_SAMPLE_LISTINGS === 'true';
}
