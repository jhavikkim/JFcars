'use client';

import { useState } from 'react';
import {
  BarChart3,
  CarFront,
  Check,
  Cog,
  Eye,
  KeyRound,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import {
  type Car,
  type PartRequest,
  type SellerInquiry,
  type SellRequest,
  type StorefrontContent,
  type OrderRecord,
  VEHICLE_SELLING_ENABLED,
} from '@/components/jfcars/config';
import { useDialog } from '@/components/jfcars/useDialog';
import { AdminRecords } from './admin/records';
import { AdminListingMetrics } from './admin/listing-metrics';
import { EBuyPanel } from './ebuy/EBuyPanel';
import { AdminStorefrontContent } from './admin/storefront-content';
import { useAdminInventory } from './admin/inventory';
import {
  AdminOverview,
  AdminBrands,
  AdminOrders,
  AdminParts,
  AdminSellerListings,
  AdminEnquiries,
} from './admin/sections';

export type AdminPersistenceStatus = 'saved' | 'saving' | 'error';

export function AdminPanel({
  inventory,
  setInventory,
  partRequests,
  setPartRequests,
  sellerInquiries,
  setSellerInquiries,
  storefrontContent,
  setStorefrontContent,
  orders,
  setOrders,
  sellRequests,
  setSellRequests,
  onListingInventoryChanged,
  onMarketplaceRevision,
  persistenceStatus,
  persistenceError,
  persistenceConflict,
  reloadMarketplace,
  close,
}: {
  inventory: Car[];
  setInventory: (cars: Car[]) => void;
  partRequests: PartRequest[];
  setPartRequests: (requests: PartRequest[]) => void;
  sellerInquiries: SellerInquiry[];
  setSellerInquiries: (inquiries: SellerInquiry[]) => void;
  storefrontContent: StorefrontContent;
  setStorefrontContent: (content: StorefrontContent) => void;
  orders: OrderRecord[];
  setOrders: (orders: OrderRecord[]) => void;
  sellRequests: SellRequest[];
  setSellRequests: (requests: SellRequest[]) => void;
  onListingInventoryChanged: (inventory: Car[]) => void;
  onMarketplaceRevision: (revision: number) => void;
  persistenceStatus: AdminPersistenceStatus;
  persistenceError: boolean;
  persistenceConflict: boolean;
  reloadMarketplace: () => void;
  close: () => void;
}) {
  const [tab, setTab] = useState('dashboard');
  const [reviewError, setReviewError] = useState('');
  const [actionError, setActionError] = useState('');
  useDialog(close);
  const rentalOrders = orders.filter((order) =>
    order.items.some((item) => item.kind === 'rent'),
  );
  const { table: inventoryTable, dialogs: inventoryDialogs } =
    useAdminInventory({ inventory, setInventory, active: tab === 'inventory' });
  const updateOrderStatus = async (id: string, status: string) => {
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'order-status', id, status }),
      });
      if (!response.ok) throw new Error('Order status update failed');
      setOrders(
        orders.map((order) => (order.id === id ? { ...order, status } : order)),
      );
      setActionError('');
    } catch {
      setActionError(
        'The order status could not be saved. Check the connection and try again.',
      );
    }
  };
  const updatePartStatus = async (
    id: string,
    status: PartRequest['status'],
  ) => {
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'part-status', id, status }),
      });
      if (!response.ok) throw new Error('Part request status update failed');
      setPartRequests(
        partRequests.map((item) =>
          item.id === id ? { ...item, status } : item,
        ),
      );
      setActionError('');
    } catch {
      setActionError(
        'The part request could not be saved. Check the connection and try again.',
      );
    }
  };
  const archivePart = async (id: string) => {
    if (!window.confirm('Move this part request to the archive?')) return;
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'part-archive', id }),
      });
      if (!response.ok) throw new Error('Part request archive failed');
      setPartRequests(partRequests.filter((item) => item.id !== id));
      setActionError('');
    } catch {
      setActionError(
        'The part request could not be archived. Check the connection and try again.',
      );
    }
  };
  const archiveInquiry = async (id: string) => {
    if (!window.confirm('Move this inquiry to the archive?')) return;
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'inquiry-archive', id }),
      });
      if (!response.ok) throw new Error('Inquiry archive failed');
      setSellerInquiries(sellerInquiries.filter((item) => item.id !== id));
      setActionError('');
    } catch {
      setActionError(
        'The enquiry could not be archived. Check the connection and try again.',
      );
    }
  };
  const reviewSellRequest = async (
    request: SellRequest,
    action:
      | 'sell-accept'
      | 'sell-reject'
      | 'sell-reserve'
      | 'sell-release'
      | 'sell-sold',
    options?: { detailsChecked?: boolean; finalSalePriceXaf?: number },
  ) => {
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, id: request.id, ...options }),
      });
      if (!response.ok) {
        setReviewError(
          response.status === 409
            ? 'Marketplace data changed while this request was being reviewed. Reload the latest data before trying again.'
            : 'This seller request could not be updated. Reload the latest data and try again.',
        );
        return;
      }
      if (
        action === 'sell-reserve' ||
        action === 'sell-release' ||
        action === 'sell-sold'
      ) {
        const data = await fetch('/api/marketplace', {
          cache: 'no-store',
        }).then((reply) => {
          if (!reply.ok) throw new Error('Could not reload marketplace');
          return reply.json() as Promise<{
            sellRequests: SellRequest[];
            inventory: Car[];
          }>;
        });
        setSellRequests(data.sellRequests);
        onListingInventoryChanged(data.inventory);
        setReviewError('');
        return;
      }
      let publishedCar: Car | undefined;
      if (action === 'sell-accept') {
        const result = (await response.json()) as {
          car: Car;
          revision: number;
        };
        if (Number.isInteger(result.revision))
          onMarketplaceRevision(result.revision);
        publishedCar = result.car;
        onListingInventoryChanged([
          result.car,
          ...inventory.filter((car) => car.id !== result.car.id),
        ]);
      }
      setReviewError('');
      setSellRequests(
        sellRequests.map((item) =>
          item.id === request.id
            ? {
                ...item,
                status: action === 'sell-accept' ? 'Accepted' : 'Rejected',
                ...(publishedCar ? { car: publishedCar } : {}),
              }
            : item,
        ),
      );
    } catch {
      setReviewError(
        'This seller request could not be updated. Check the connection and try again.',
      );
    }
  };
  const menu = [
    ['dashboard', 'Overview', BarChart3],
    ['inventory', 'Inventory', CarFront],
    ['brands', 'Brands & models', Cog],
    ['orders', 'Orders', ShoppingBag],
    ['rentals', 'Rentals', KeyRound],
    ['parts', 'Part requests', Package],
    ['seller-listings', 'Seller listings', Plus],
    ['customers', 'Customer enquiries', User],
    ['accounts', 'User accounts', User],
    ['archive', 'Archive', Package],
    ['ebuy', 'eBuy', ShoppingBag],
    ['content', 'Site content', Settings],
  ] as const;
  return (
    <div className="layer admin-layer" role="presentation">
      <dialog open className="admin-panel" aria-label="JFcars admin console">
        <aside>
          <button className="logo" onClick={close}>
            <span>JF</span>cars<i>.</i>
          </button>
          <small>ADMIN CONSOLE</small>
          <nav>
            {menu
              .filter(
                ([id]) => VEHICLE_SELLING_ENABLED || id !== 'seller-listings',
              )
              .map(([id, label, Icon]) => (
                <button
                  className={tab === id ? 'active' : ''}
                  key={id}
                  onClick={() => setTab(id)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
          </nav>
          <div className="admin-user">
            <span>AK</span>
            <div>
              <b>Admin</b>
              <small>Full access</small>
            </div>
          </div>
        </aside>
        <main>
          <header>
            <div>
              <p>JFcars operations</p>
              <h2>{menu.find((x) => x[0] === tab)?.[1]}</h2>
            </div>
            <output
              className={`admin-persistence-status ${persistenceStatus}`}
              aria-live="polite"
            >
              {persistenceStatus === 'saving' ? (
                <>Saving to database…</>
              ) : persistenceStatus === 'error' ? (
                <>Save failed</>
              ) : (
                <>
                  <Check /> Saved to database
                </>
              )}
            </output>
            <button onClick={close}>
              <Eye />
              View storefront
            </button>
            <button className="admin-x" onClick={close}>
              <X />
            </button>
          </header>
          <div className="admin-content">
            {persistenceError && (
              <div className="admin-sync-error" role="alert">
                <span>
                  {persistenceConflict
                    ? 'Another administrator updated the marketplace. Reload the latest data before editing again.'
                    : 'This change was not saved. Check the listing location, rental rate and connection, then try again.'}
                </span>
                {persistenceConflict && (
                  <button type="button" onClick={reloadMarketplace}>
                    Reload latest data
                  </button>
                )}
              </div>
            )}
            {reviewError && (
              <div className="admin-sync-error" role="alert">
                <span>{reviewError}</span>
                <button type="button" onClick={reloadMarketplace}>
                  Reload latest data
                </button>
              </div>
            )}
            {actionError && (
              <div className="admin-sync-error" role="alert">
                <span>{actionError}</span>
                <button type="button" onClick={() => setActionError('')}>
                  Dismiss
                </button>
              </div>
            )}
            {tab === 'dashboard' && (
              <AdminOverview
                inventory={inventory}
                rentalOrders={rentalOrders}
                partRequests={partRequests}
                sellerInquiries={sellerInquiries}
                sellRequests={sellRequests}
                setTab={setTab}
              />
            )}
            {inventoryTable}
            {tab === 'brands' && <AdminBrands inventory={inventory} />}
            {(tab === 'orders' || tab === 'rentals') && (
              <AdminOrders
                tab={tab}
                orders={orders}
                rentalOrders={rentalOrders}
                updateOrderStatus={updateOrderStatus}
              />
            )}
            {tab === 'parts' && (
              <AdminParts
                partRequests={partRequests}
                updatePartStatus={updatePartStatus}
                archivePart={archivePart}
              />
            )}
            {VEHICLE_SELLING_ENABLED && tab === 'seller-listings' && (
              <>
                <AdminListingMetrics />
                <AdminSellerListings sellRequests={sellRequests} reviewSellRequest={reviewSellRequest} />
              </>
            )}
            {tab === 'customers' && (
              <AdminEnquiries
                inventory={inventory}
                sellerInquiries={sellerInquiries}
                archiveInquiry={archiveInquiry}
              />
            )}
            {tab === 'ebuy' && <EBuyPanel lang="en" admin signedIn />}
            {(tab === 'accounts' || tab === 'archive') && (
              <AdminRecords
                view={tab}
                key={tab}
                onRestore={() => {
                  void fetch('/api/marketplace', { cache: 'no-store' })
                    .then(async (response) => {
                      if (!response.ok) throw new Error('Refresh failed');
                      const data = (await response.json()) as {
                        partRequests: PartRequest[];
                        sellerInquiries: SellerInquiry[];
                      };
                      setPartRequests(data.partRequests);
                      setSellerInquiries(data.sellerInquiries);
                    })
                    .catch(() =>
                      setActionError(
                        'The record was restored. Reload to refresh the active list.',
                      ),
                    );
                }}
              />
            )}
            <AdminStorefrontContent
              active={tab === 'content'}
              storefrontContent={storefrontContent}
              setStorefrontContent={setStorefrontContent}
              persistenceStatus={persistenceStatus}
            />
          </div>
        </main>
      </dialog>
      {inventoryDialogs}
    </div>
  );
}
