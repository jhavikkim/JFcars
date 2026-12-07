import { ebuyStatuses, sourceMarkets, type EBuyQueue } from '@/lib/ebuy';
import type { EBuyPlatform } from '@/lib/ebuy-platforms';
import { statusCopy } from '@/lib/ebuy-status-copy';

const queueLabels = {
  awaiting_review: 'Awaiting review',
  overdue: 'Overdue (24h)',
  awaiting_customer: 'Awaiting customer',
  to_purchase: 'To purchase',
  in_fulfillment: 'In fulfillment',
} satisfies Record<keyof EBuyQueue, string>;

export function EBuyQueueFilters({
  queue,
  platforms,
  onApply,
}: {
  queue?: EBuyQueue;
  platforms: EBuyPlatform[];
  onApply: (filters: string) => void;
}) {
  return (
    <>
      {queue && (
        <dl className="ebuy-queue">
          {(Object.keys(queueLabels) as (keyof EBuyQueue)[]).map((key) => (
            <div key={key}>
              <dt>{queueLabels[key]}</dt>
              <dd>{queue[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      <form
        className="operations-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const filters = new URLSearchParams();
          for (const [field, value] of data) {
            if (typeof value === 'string' && value.trim())
              filters.set(field, value.trim());
          }
          onApply(filters.toString());
        }}
        onReset={() => onApply('')}
      >
        <label>
          Search requests
          <input
            type="search"
            name="q"
            maxLength={150}
            placeholder="Product, email, destination or request ID"
          />
        </label>
        <label>
          Request status
          <select name="status">
            <option value="">All statuses</option>
            <option value="overdue">Overdue review</option>
            {ebuyStatuses.map((status) => (
              <option key={status} value={status}>
                {statusCopy[status].en}
              </option>
            ))}
          </select>
        </label>
        <label>
          Source market
          <select name="market">
            <option value="">All markets</option>
            {sourceMarkets.map((market) => (
              <option key={market}>{market}</option>
            ))}
          </select>
        </label>
        <label>
          Sourcing platform
          <select name="platform">
            <option value="">All platforms</option>
            <option value="legacy">Older requests without a platform</option>
            {platforms.map((platform) => (
              <option key={platform.id} value={platform.id}>
                {platform.name} · {platform.market}
              </option>
            ))}
          </select>
        </label>
        <div className="operations-actions operations-wide ebuy-filter-actions">
          <button className="dialog-primary">Apply filters</button>
          <button type="reset">Clear filters</button>
        </div>
      </form>
    </>
  );
}
