export function storefrontMode(value: unknown) {
  return value === 'rent' || value === 'parts' ? value : 'buy';
}

export function storefrontPage(value: unknown) {
  return value === 'gallery' ||
    value === 'about' ||
    value === 'contact' ||
    value === 'ebuy'
    ? value
    : 'market';
}

export function storefrontPath(mode: string, page: string) {
  if (page !== 'market') return `/?view=${page}`;
  return mode === 'buy' ? '/' : `/?mode=${mode}`;
}
