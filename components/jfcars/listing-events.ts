function viewedCars(day: string): number[] {
  const saved = JSON.parse(localStorage.getItem('jfcars:views') || 'null') as {
    day: string;
    ids: number[];
  } | null;
  return saved?.day === day && Array.isArray(saved.ids) ? saved.ids : [];
}

export function trackListingEvent(carId: number, event: 'view' | 'whatsapp') {
  const key = `jfcars:${event}:${carId}`;
  const day = new Date().toISOString().slice(0, 10);
  let visitor: string | undefined;
  if (event === 'view') {
    const visitorKey = 'jfcars:daily-visitor';
    try {
      const saved = localStorage.getItem(visitorKey);
      visitor = saved?.startsWith(`${day}:`)
        ? saved.slice(day.length + 1)
        : crypto.randomUUID();
      localStorage.setItem(visitorKey, `${day}:${visitor}`);
      if (viewedCars(day).includes(carId)) return;
    } catch {
      // The server also deduplicates views if browser storage is disabled.
    }
  } else {
    try {
      const prior = Number(window.sessionStorage.getItem(key));
      if (Date.now() - prior < 30 * 60_000) return;
      window.sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // Storage can be unavailable in a private or restricted browser.
    }
  }
  void fetch('/api/marketplace', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'listing-event', event, carId, visitor }),
  })
    .then((response) => {
      if (!response.ok || event !== 'view') return;
      localStorage.setItem(
        'jfcars:views',
        JSON.stringify({ day, ids: [...new Set([...viewedCars(day), carId])] }),
      );
    })
    .catch(() => undefined);
}
