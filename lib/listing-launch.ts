export const privateListingLimit = 2;
export const listingDays = 60;

export function normalizeChassisNumber(value: unknown) {
  if (typeof value !== 'string' || value.length > 64) return '';
  const number = value
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
  return /^(?=.*\d)[A-Z0-9]{6,25}$/.test(number) ? number : '';
}

export function isSellerListingVisible(car: {
  listingExpiresAt?: string;
  listingSoldAt?: string;
}) {
  return (
    !car.listingSoldAt &&
    (!car.listingExpiresAt ||
      Date.parse(car.listingExpiresAt.replace(' ', 'T') + 'Z') > Date.now())
  );
}
