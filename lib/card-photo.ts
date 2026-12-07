const cardSourcePattern =
  /^storefront\/(?:vehicle|seller-photo)\/\d+-[a-f0-9-]{36}\.(?:avif|jpg|png|webp)$/;

export function cardPhotoKey(key: string) {
  return cardSourcePattern.test(key) ? `${key}/card.webp` : null;
}

export function cardPhotoUrl(url: string) {
  if (!url.startsWith('/api/media?')) return url;
  const params = new URLSearchParams(url.slice('/api/media?'.length));
  const key = params.get('key');
  if (!key || !cardPhotoKey(key)) return url;
  params.set('size', 'card');
  return `/api/media?${params}`;
}
