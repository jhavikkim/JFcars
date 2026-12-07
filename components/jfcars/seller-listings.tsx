'use client';

import { useEffect, useState } from 'react';
import type { Lang, SellerListings } from '@/lib/marketplace/types';
import { sellerListingCopy } from './seller-listing-copy';
import { carPagePath } from '@/lib/car-links';
import { requestJson } from './request-json';

export function SellerListingsPanel({
  lang,
  onChange,
}: {
  lang: Lang;
  onChange: () => void;
}) {
  const labels = sellerListingCopy[lang];
  const [data, setData] = useState<SellerListings>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState<{
    id: string;
    action: 'sold' | 'renew';
  }>();
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<SellerListings>(
      '/api/listings',
      undefined,
      controller.signal,
    )
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setError(labels.error);
      });
    return () => controller.abort();
  }, [labels.error]);

  async function applyDecision() {
    if (!decision) return;
    setError('');
    setBusy(true);
    try {
      await requestJson('/api/listings', decision);
      setDecision(undefined);
      onChange();
      setData(await requestJson<SellerListings>('/api/listings'));
    } catch {
      setError(decision.action === 'renew' ? labels.renewError : labels.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="operations">
      <h3>{labels.listings}</h3>
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
      {!data && !error && <p>{labels.loading}</p>}
      {data?.listings.length === 0 && <p>{labels.empty}</p>}
      {data?.listings.map((item) => {
        const expires = item.expiresAt
          ? Date.parse(item.expiresAt.replace(' ', 'T') + 'Z')
          : 0;
        const visible = !item.expired && !item.soldAt && !item.removed;
        const active =
          item.status === 'Accepted' && !item.removed && !item.soldAt;
        const status =
          item.status === 'Pending'
            ? labels.pending
            : item.status === 'Rejected'
              ? labels.rejected
              : item.soldAt
                ? labels.sold
                : item.removed
                  ? labels.removed
                  : visible
                    ? labels.live
                    : labels.expired;
        return (
          <article className="operations-card" key={item.id}>
            <h4>
              {item.car.year} {item.car.make} {item.car.model}
            </h4>
            <p>
              {status}
              {expires && visible
                ? ` · ${labels.expires} ${new Date(expires).toLocaleDateString(lang)}`
                : ''}
            </p>
            {item.status === 'Accepted' && (
              <p>
                {item.views ?? 0} {labels.views} · {item.inquiries ?? 0}{' '}
                {labels.inquiries} · {item.whatsappClicks ?? 0} {labels.clicks}
              </p>
            )}
            {active && (
              <div className="operations-actions seller-listing-actions">
                {visible && (
                  <a href={carPagePath(item.car.id, lang)}>{labels.live}</a>
                )}
                {item.canRenew && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setDecision({ id: item.id, action: 'renew' })
                    }
                  >
                    {labels.renew}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDecision({ id: item.id, action: 'sold' })}
                >
                  {labels.markSold}
                </button>
              </div>
            )}
            {decision?.id === item.id && (
              <div className="seller-listing-actions">
                <p>
                  {decision.action === 'sold'
                    ? labels.confirmSold
                    : labels.confirmRenew}
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyDecision()}
                >
                  {decision.action === 'sold' ? labels.markSold : labels.renew}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDecision(undefined)}
                >
                  {labels.cancel}
                </button>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
