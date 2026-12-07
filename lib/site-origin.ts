import { publicSiteUrl } from './email';

export function storefrontOrigin(headers: Pick<Headers, 'get'>) {
  const host = headers.get('host') || '';
  const forwarded = headers.get('x-forwarded-host');
  const previewHost = 'jfcars.jhavik-kim.chatgpt.site';
  if (host === previewHost || forwarded === previewHost)
    return `https://${previewHost}`;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && forwarded === null)
    return `http://${host}`;
  return publicSiteUrl();
}
