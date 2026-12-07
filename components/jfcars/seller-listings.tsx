'use client';

import { useEffect, useState } from 'react';
import type { Lang, SellerListings } from '@/lib/marketplace/types';
import { listingStatusCopy, sellerListingCopy } from './seller-listing-copy';
import { money } from './config';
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
  const lifecycle = listingStatusCopy[lang];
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

  async function updateListing(
    action: 'renew' | 'sold' | 'reserve' | 'release',
    id: string,
    finalSalePriceXaf?: number,
  ) {
    setError('');
    setBusy(true);
    try {
      await requestJson('/api/listings', { action, id, finalSalePriceXaf });
      setDecision(undefined);
      onChange();
      setData(await requestJson<SellerListings>('/api/listings'));
    } catch {
      setError(action === 'renew' ? labels.renewError : labels.error);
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
                    ? item.reservedAt
                      ? lifecycle.reserved
                      : labels.live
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
            {item.soldAt && item.finalSalePriceXaf !== undefined && (
              <p>
                {lifecycle.price} · {money(item.finalSalePriceXaf, lang)}
              </p>
            )}
            {item.status === 'Accepted' && (
              <p>
                {item.views ?? 0} {labels.views} · {item.inquiries ?? 0}{' '}
                {labels.inquiries} · {item.whatsappClicks ?? 0} {labels.clicks}
              </p>
            )}
            {active && (
              <div className="operations-actions seller-listing-actions">
                {visible && (
                  <a href={carPagePath(item.car.id, lang)}>
                    {item.reservedAt ? lifecycle.reserved : labels.live}
                  </a>
                )}
                {(visible || item.reservedAt) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void updateListing(
                        item.reservedAt ? 'release' : 'reserve',
                        item.id,
                      )
                    }
                  >
                    {item.reservedAt ? lifecycle.release : lifecycle.reserve}
                  </button>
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
              <form
                className="seller-listing-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  const price =
                    decision.action === 'sold'
                      ? Number(new FormData(event.currentTarget).get('price'))
                      : undefined;
                  void updateListing(decision.action, item.id, price);
                }}
              >
                <p>
                  {decision.action === 'sold'
                    ? labels.confirmSold
                    : labels.confirmRenew}
                </p>
                {decision.action === 'sold' && (
                  <label>
                    {lifecycle.price}
                    <input
                      name="price"
                      type="number"
                      min={1}
                      max={1_000_000_000_000}
                      step={1}
                      required
                    />
                  </label>
                )}
                <button type="submit" disabled={busy}>
                  {decision.action === 'sold' ? labels.markSold : labels.renew}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDecision(undefined)}
                >
                  {labels.cancel}
                </button>
              </form>
            )}
          </article>
        );
      })}
    </section>
  );
}
