import { useEffect, useState } from 'react';
import type { ListingLaunchMetrics } from '@/lib/listing-store';
import { requestJson } from '../request-json';

export function AdminListingMetrics() {
  const [metrics, setMetrics] = useState<ListingLaunchMetrics>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<ListingLaunchMetrics>(
      '/api/admin?view=listing-metrics',
      undefined,
      controller.signal,
    )
      .then(setMetrics)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <section className="admin-card listing-metrics">
      <h3>Listing performance</h3>
      {error && <p role="alert">Could not load listing metrics.</p>}
      {!metrics && !error && <p>Loading listing metrics…</p>}
      {metrics?.totals && (
        <p>
          {metrics.totals.active_listings} active listings ·{' '}
          {metrics.totals.views} views · {metrics.totals.inquiries} enquiries ·{' '}
          {metrics.totals.whatsapp_clicks} WhatsApp clicks
        </p>
      )}
      <h4>First enquiry within 14 days</h4>
      <p>
        Trial paid placement after two consecutive months in the same market
        with at least 50 new listings per month and at least half receiving an
        enquiry. WhatsApp clicks are tracked separately.
      </p>
      {metrics &&
        (metrics.cohorts.length > 0 ? (
          <div className="listing-metrics-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Market</th>
                  <th scope="col">New listings</th>
                  <th scope="col">Received an enquiry</th>
                </tr>
              </thead>
              <tbody>
                {metrics.cohorts.map((cohort) => (
                  <tr key={`${cohort.month}-${cohort.market}`}>
                    <td>{cohort.month}</td>
                    <td>{cohort.market}</td>
                    <td>{cohort.listings}</td>
                    <td>
                      {cohort.listings_with_inquiry} (
                      {Math.round(
                        (100 * cohort.listings_with_inquiry) / cohort.listings,
                      )}
                      %)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            Monthly results appear once all listings from that month have had 14
            days to receive enquiries.
          </p>
        ))}
    </section>
  );
}
