import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
  type Car,
  type PartRequest,
  type OrderRecord,
  type SellerInquiry,
  type SellRequest,
  VEHICLE_SELLING_ENABLED,
  catalogBrands,
  carPlace,
  money,
} from '@/components/jfcars/config';
import { BrandLogo } from '@/components/jfcars/marketplace-panels';
import { mailtoHref, telHref } from '@/lib/contact';

export function AdminOverview({
  inventory,
  rentalOrders,
  partRequests,
  sellerInquiries,
  sellRequests,
  setTab,
}: {
  inventory: Car[];
  rentalOrders: OrderRecord[];
  partRequests: PartRequest[];
  sellerInquiries: SellerInquiry[];
  sellRequests: SellRequest[];
  setTab: (tab: string) => void;
}) {
  return (
    <>
      <div className="admin-stats">
        <div>
          <span>Live listings</span>
          <b>{inventory.filter((car) => !car.hidden).length}</b>
          <small>
            Across {new Set(inventory.map((c) => c.make)).size} brands
          </small>
        </div>
        <div>
          <span>Rental bookings</span>
          <b>{rentalOrders.length}</b>
          <small>Submitted rental requests</small>
        </div>
        <div>
          <span>Parts requests</span>
          <b>{partRequests.length}</b>
          <small>
            {partRequests.filter((request) => request.status === 'Open').length}{' '}
            awaiting review
          </small>
        </div>
        <div>
          <span>Seller enquiries</span>
          <b>{sellerInquiries.length}</b>
          <small>Saved from listing forms</small>
        </div>
      </div>
      <section className="admin-card">
        <h3>Needs attention</h3>
        {[
          [
            `${partRequests.filter((request) => request.status === 'Open').length} new part requests need matching`,
            'parts',
          ],
          [`${sellerInquiries.length} seller enquiries received`, 'customers'],
          [
            `${sellRequests.filter((request) => request.status === 'Pending').length} seller listings need review`,
            'seller-listings',
          ],
          [
            `${inventory.filter((car) => car.images?.length === 1).length} listings need more photos`,
            'inventory',
          ],
        ]
          .filter(
            ([, target]) =>
              VEHICLE_SELLING_ENABLED || target !== 'seller-listings',
          )
          .map(([x, target], i) => (
            <div className="attention" key={x}>
              <span>{i + 1}</span>
              <b>{x}</b>
              <button onClick={() => setTab(target)}>
                Review <ArrowRight />
              </button>
            </div>
          ))}
      </section>
    </>
  );
}

export function AdminBrands({ inventory }: { inventory: Car[] }) {
  const managedBrands = catalogBrands(inventory);
  return (
    <>
      <div className="admin-toolbar">
        <div>
          <h3>Brands and models</h3>
          <p>Manage the filters shown to customers.</p>
        </div>
        <small>Brands and models are derived from the live inventory.</small>
      </div>
      <div className="brand-admin-grid">
        {managedBrands.map((b) => {
          const models = Array.from(
            new Set(
              inventory
                .filter((car) =>
                  car.make.toLowerCase().includes(b.name.toLowerCase()),
                )
                .map((car) => car.model),
            ),
          );
          return (
            <article key={b.name}>
              <BrandLogo name={b.name} slug={b.slug} />
              <div>
                <h4>{b.name}</h4>
                <p>
                  {models.length} models · {b.count} listings
                </p>
              </div>
              <div>
                {models.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function AdminOrders({
  tab,
  orders,
  rentalOrders,
  updateOrderStatus,
}: {
  tab: 'orders' | 'rentals';
  orders: OrderRecord[];
  rentalOrders: OrderRecord[];
  updateOrderStatus: (id: string, status: string) => Promise<void>;
}) {
  return (
    <section className="admin-card admin-collection">
      <div>
        <h3>{tab === 'rentals' ? 'Rental bookings' : 'Orders'}</h3>
        <b>{tab === 'rentals' ? rentalOrders.length : orders.length} total</b>
      </div>
      {(tab === 'rentals' ? rentalOrders : orders).length ? (
        (tab === 'rentals' ? rentalOrders : orders).map((order) => (
          <article key={order.id}>
            <span>{order.id.slice(0, 2).toUpperCase()}</span>
            <b>
              {order.email} ·{' '}
              {order.items.map((item) => item.vehicle).join(', ')} ·{' '}
              {money(order.total, 'en')}
            </b>
            {order.items.some((item) => item.rentalStart) && (
              <small>
                {order.items
                  .filter((item) => item.rentalStart)
                  .map(
                    (item) =>
                      `${item.rentalStart} → ${item.rentalEnd} · ${item.rentalDays} days · pickup ${item.pickup}`,
                  )
                  .join(' | ')}
              </small>
            )}
            <select
              value={order.status}
              onChange={(event) =>
                void updateOrderStatus(order.id, event.target.value)
              }
            >
              <option>New</option>
              <option>Contacted</option>
              <option>Complete</option>
              <option>Cancelled</option>
            </select>
          </article>
        ))
      ) : (
        <p>No submitted requests yet.</p>
      )}
    </section>
  );
}

export function AdminParts({
  partRequests,
  updatePartStatus,
  archivePart,
}: {
  partRequests: PartRequest[];
  updatePartStatus: (
    id: string,
    status: PartRequest['status'],
  ) => Promise<void>;
  archivePart: (id: string) => Promise<void>;
}) {
  return (
    <section className="admin-card admin-collection">
      <div>
        <h3>Parts requests</h3>
        <b>{partRequests.length} total</b>
      </div>
      {partRequests.length ? (
        partRequests.map((request) => (
          <article key={request.id}>
            <span>{request.id.toString().slice(-2)}</span>
            <div className="part-request-summary">
              <b>
                {request.vehicle} · {request.part} · {request.delivery}
              </b>
              <small>
                {request.contactName || 'Customer'}
                {request.contactEmail && (
                  <a href={mailtoHref(request.contactEmail)}>
                    {request.contactEmail}
                  </a>
                )}
                {request.contactPhone && (
                  <a href={telHref(request.contactPhone)}>
                    {request.contactPhone}
                  </a>
                )}
              </small>
              {request.details && <small>{request.details}</small>}
            </div>
            <select
              value={request.status}
              onChange={(event) =>
                void updatePartStatus(
                  request.id,
                  event.target.value as PartRequest['status'],
                )
              }
            >
              <option>Open</option>
              <option>In progress</option>
              <option>Complete</option>
            </select>
            <button onClick={() => void archivePart(request.id)}>
              Archive
            </button>
          </article>
        ))
      ) : (
        <p>No part requests yet.</p>
      )}
    </section>
  );
}

export function AdminSellerListings({
  sellRequests,
  reviewSellRequest,
}: {
  sellRequests: SellRequest[];
  reviewSellRequest: (
    request: SellRequest,
    action:
      | 'sell-accept'
      | 'sell-reject'
      | 'sell-reserve'
      | 'sell-release'
      | 'sell-sold',
    options?: { detailsChecked?: boolean; finalSalePriceXaf?: number },
  ) => Promise<void>;
}) {
  return (
    <section className="admin-card admin-collection sell-requests">
      <div>
        <h3>Seller listing requests</h3>
        <b>
          {
            sellRequests.filter((request) => request.status === 'Pending')
              .length
          }{' '}
          pending
        </b>
      </div>
      {sellRequests.length ? (
        sellRequests.map((request) => (
          <article key={request.id}>
            <Image
              src={request.car.image}
              alt=""
              width={160}
              height={100}
              unoptimized
              loading="lazy"
              decoding="async"
              sizes="80px"
            />
            <b>
              {request.car.make} {request.car.model} ·{' '}
              {carPlace(request.car, 'en')} · {money(request.car.price, 'en')}
            </b>
            <small>
              {request.soldAt
                ? 'Sold'
                : request.removed
                  ? 'Removed'
                  : request.expired
                    ? 'Expired'
                    : request.reservedAt
                      ? 'Reserved'
                      : request.status}
            </small>
            <small>
              {request.car.sellerType} · Chassis:{' '}
              {request.chassisNumber || 'Not provided'}
            </small>
            {request.expiresAt && (
              <small>Expires {request.expiresAt.slice(0, 10)}</small>
            )}
            {request.status === 'Accepted' && (
              <small>
                {request.views ?? 0} views · {request.inquiries ?? 0} enquiries
                · {request.whatsappClicks ?? 0} WhatsApp clicks
              </small>
            )}
            {request.sellerEmail && (
              <a href={mailtoHref(request.sellerEmail)}>
                {request.sellerEmail}
              </a>
            )}
            {request.car.verified && <small>Listing verified</small>}
            {request.finalSalePriceXaf !== undefined && (
              <small>
                Final sale price · {money(request.finalSalePriceXaf, 'en')}
              </small>
            )}
            {request.status === 'Pending' && (
              <form
                className="request-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  void reviewSellRequest(request, 'sell-accept', {
                    detailsChecked: new FormData(event.currentTarget).has(
                      'detailsChecked',
                    ),
                  });
                }}
              >
                {request.chassisNumber && (
                  <label>
                    <input type="checkbox" name="detailsChecked" /> I checked
                    the listing details and chassis number
                  </label>
                )}
                <button>Publish</button>
                <button
                  type="button"
                  className="reject-listing"
                  onClick={() => void reviewSellRequest(request, 'sell-reject')}
                >
                  Reject
                </button>
              </form>
            )}
            {request.status === 'Accepted' && !request.soldAt && (
              <form
                className="request-actions"
                onSubmit={(event) => {
                  event.preventDefault();
                  void reviewSellRequest(request, 'sell-sold', {
                    finalSalePriceXaf: Number(
                      new FormData(event.currentTarget).get('price'),
                    ),
                  });
                }}
              >
                {(request.reservedAt ||
                  (!request.expired && !request.removed)) && (
                  <button
                    type="button"
                    onClick={() =>
                      void reviewSellRequest(
                        request,
                        request.reservedAt ? 'sell-release' : 'sell-reserve',
                      )
                    }
                  >
                    {request.reservedAt ? 'Make available' : 'Mark reserved'}
                  </button>
                )}
                <label>
                  Final sale price (XAF)
                  <input
                    name="price"
                    type="number"
                    min={1}
                    max={1_000_000_000_000}
                    step={1}
                    required
                  />
                </label>
                <button>Mark sold</button>
              </form>
            )}
          </article>
        ))
      ) : (
        <p>No seller listing requests yet.</p>
      )}
    </section>
  );
}

export function AdminEnquiries({
  inventory,
  sellerInquiries,
  archiveInquiry,
}: {
  inventory: Car[];
  sellerInquiries: SellerInquiry[];
  archiveInquiry: (id: string) => Promise<void>;
}) {
  return (
    <section className="admin-card admin-collection">
      <div>
        <h3>Seller enquiries</h3>
        <b>{sellerInquiries.length} total</b>
      </div>
      {sellerInquiries.length ? (
        sellerInquiries.map((inquiry) => {
          const car = inventory.find((item) => item.id === inquiry.carId);
          return (
            <article key={inquiry.id}>
              <span>{inquiry.id.toString().slice(-2)}</span>
              <b>
                {inquiry.customer} · {inquiry.phone} ·{' '}
                {car ? `${car.make} ${car.model}` : 'Listing unavailable'}
              </b>
              <small>{inquiry.message}</small>
              <button onClick={() => void archiveInquiry(inquiry.id)}>
                Archive
              </button>
            </article>
          );
        })
      ) : (
        <p>No seller enquiries yet.</p>
      )}
    </section>
  );
}
