import { useState } from 'react';
import {
  adminTransitions,
  type EBuyRequest,
  type EBuyStatus,
} from '@/lib/ebuy';
import { statusCopy } from '@/lib/ebuy-status-copy';

export function EBuyStaffUpdate({
  item,
  busy,
  save,
}: {
  item: EBuyRequest;
  busy: boolean;
  save: (body: object) => Promise<void>;
}) {
  const options = adminTransitions[item.status];
  const [status, setStatus] = useState(options?.[0] ?? '');
  if (!options) return null;
  return (
    <form
      className="operations-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void save({
          action: 'staff-update',
          id: item.id,
          eventId: item.last_event_id,
          status,
          goodsXaf: Number(data.get('goods')),
          shippingXaf: Number(data.get('shipping')),
          availabilityConfirmed: data.has('availabilityConfirmed'),
          details: data.get('details'),
          tracking: data.get('tracking'),
        });
      }}
    >
      <label>
        Next status
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as EBuyStatus)}
        >
          {options.map((value) => (
            <option key={value} value={value}>
              {value === 'quoted' ? 'Publish quote' : statusCopy[value].en}
            </option>
          ))}
        </select>
      </label>
      {status === 'quoted' && (
        <>
          <label>
            Confirmed goods price in XAF
            <input
              name="goods"
              type="number"
              min="1"
              step="1"
              defaultValue={item.goods_xaf ?? ''}
              required
            />
          </label>
          <label>
            Shipping to destination in XAF
            <input
              name="shipping"
              type="number"
              min="0"
              step="1"
              defaultValue={item.shipping_xaf ?? ''}
              required
            />
          </label>
          <label className="operations-wide">
            Estimated delivery and quote notes
            <textarea
              name="details"
              maxLength={2000}
              defaultValue={item.quote_details ?? ''}
              required
            />
          </label>
          <div className="operations-wide">
            <label>
              <span>
                <input type="checkbox" name="availabilityConfirmed" required />{' '}
                I checked availability and the current price.
              </span>
            </label>
            <p>Exclude customs charges. The customer pays them separately.</p>
          </div>
        </>
      )}
      {status === 'unavailable' && (
        <label className="operations-wide">
          Availability update
          <textarea name="details" required maxLength={2000} />
        </label>
      )}
      {status === 'shipped' && (
        <label>
          Tracking reference
          <input name="tracking" maxLength={200} required />
        </label>
      )}
      <button className="dialog-primary" disabled={busy}>
        Save update
      </button>
    </form>
  );
}
