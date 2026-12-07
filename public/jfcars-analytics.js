(() => {
  const website = document.currentScript?.dataset.websiteId;
  if (
    !website ||
    navigator.doNotTrack === '1' ||
    globalThis.globalPrivacyControl
  )
    return;
  const path = location.pathname;
  if (path !== '/' && !/^\/(cars\/\d+|policies\/(privacy|terms))$/.test(path))
    return;
  void fetch('/analytics/collect', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'event',
      payload: { website, hostname: location.hostname, url: path },
    }),
  }).catch(() => undefined);
})();
