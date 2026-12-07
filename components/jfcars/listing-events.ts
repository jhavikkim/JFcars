export function trackListingEvent(carId: number, event: 'view' | 'whatsapp') {
  const key = `jfcars:${event}:${carId}`;
  try {
    const prior = Number(window.sessionStorage.getItem(key));
    if (Date.now() - prior < 30 * 60_000) return;
    window.sessionStorage.setItem(key, String(Date.now()));
  } catch {
    // Storage can be unavailable in a private or restricted browser.
  }
  void fetch('/api/marketplace', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'listing-event', event, carId }),
  }).catch(() => undefined);
}
