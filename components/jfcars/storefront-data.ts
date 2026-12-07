import { galleryStatuses, type GalleryStatus } from '@/lib/storefront-content';

export const VEHICLE_SELLING_ENABLED = true;
export type GallerySection =
  | 'all'
  | 'preparing'
  | 'ready_to_ship'
  | 'in_transit';

export const gallerySections: {
  id: GallerySection;
  statuses: readonly GalleryStatus[];
}[] = [
  { id: 'all', statuses: galleryStatuses },
  { id: 'ready_to_ship', statuses: ['ready_to_ship', 'in_store'] },
  { id: 'preparing', statuses: ['ready_to_load', 'loaded'] },
  { id: 'in_transit', statuses: ['shipped_out', 'in_transit'] },
];

export const defaultHeroVideo =
  'https://videos.pexels.com/video-files/37074025/15705634_2160_3840_30fps.mp4';
export const defaultHeroImage = '/jfcars-central-africa-hero.webp';
export const brands = [
  { name: 'Toyota', slug: 'toyota', count: 84 },
  { name: 'BMW', slug: 'bmw', count: 58 },
  { name: 'Mercedes', slug: 'mercedes', count: 67 },
  { name: 'Tesla', slug: 'tesla', count: 42 },
  { name: 'Audi', slug: 'audi', count: 59 },
  { name: 'Volvo', slug: 'volvo', count: 31 },
  { name: 'Peugeot', slug: 'peugeot', count: 46 },
  { name: 'Honda', slug: 'honda', count: 52 },
];
export const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const citiesByCountry: Record<string, string[]> = {
  'Republic of the Congo': ['Brazzaville', 'Pointe-Noire'],
  Angola: ['Cabinda'],
  Cameroon: ['Douala'],
  Gabon: ['Libreville'],
  'DR Congo': ['Kinshasa'],
};
export const accountMarkets = Object.keys(citiesByCountry);
