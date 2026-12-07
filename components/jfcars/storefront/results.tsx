import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';
import {
  ArrowRight,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Heart,
  MapPin,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import {
  type Car,
  type Lang,
  type Currency,
  carPlace,
  localize,
  numberFor,
  money,
  rentalRate,
} from '@/components/jfcars/config';
import Image from 'next/image';
import type { Ref } from 'react';
import type { CurrencyRates } from '@/lib/exchange-rates';
import { cardPhotoUrl } from '@/lib/card-photo';
import { carPagePath } from '@/lib/car-links';
import { listingStatusCopy } from '../seller-listing-copy';
import type { MarketplaceMode } from './header';

export function StorefrontResults({
  mode,
  lang,
  currency,
  exchangeRates,
  filtered,
  activeFilterCount,
  page,
  setPage,
  sort,
  onSortChange,
  filterButtonRef,
  mobileFilters,
  onOpenFilters,
  verifiedOnly,
  availableOnly,
  latestOnly,
  sellerType,
  onToggleVerified,
  onToggleAvailable,
  onToggleLatest,
  onTogglePrivate,
  visibleCart,
  compare,
  saved,
  openVehicle,
  onSave,
  onCompare,
  onAddToCart,
  reset,
}: {
  mode: MarketplaceMode;
  lang: Lang;
  currency: Currency;
  exchangeRates: CurrencyRates;
  filtered: Car[];
  activeFilterCount: number;
  page: number;
  setPage: (page: number) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  filterButtonRef: Ref<HTMLButtonElement>;
  mobileFilters: boolean;
  onOpenFilters: () => void;
  verifiedOnly: boolean;
  availableOnly: boolean;
  latestOnly: boolean;
  sellerType: string;
  onToggleVerified: () => void;
  onToggleAvailable: () => void;
  onToggleLatest: () => void;
  onTogglePrivate: () => void;
  visibleCart: number[];
  compare: number[];
  saved: number[];
  openVehicle: (car: Car) => void;
  onSave: (id: number) => void;
  onCompare: (id: number) => void;
  onAddToCart: (id: number) => void;
  reset: () => void;
}) {
  const dictionary = useStorefrontDictionary();
  const t = dictionary.copy,
    u = dictionary.ui,
    m = dictionary.marketCopy,
    f = dictionary.flowCopy,
    a = dictionary.accessibilityCopy;
  const pageSize = 6;
  const lifecycle = listingStatusCopy[lang];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleCars = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const openListing = (
    event: React.MouseEvent<HTMLAnchorElement>,
    car: Car,
  ) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    openVehicle(car);
  };
  return (
    <div className="inventory">
      <div className="inventory-head">
        <div>
          <p>{mode === 'rent' ? m.rentReady : t.popular}</p>
          <h2 aria-live="polite">
            {filtered.length} {mode === 'rent' ? m.trip : t.results}
          </h2>
        </div>
        <div>
          <button
            ref={filterButtonRef}
            type="button"
            className="mobile-filter"
            onClick={onOpenFilters}
            aria-expanded={mobileFilters}
            aria-controls="market-filters"
          >
            <SlidersHorizontal /> {t.filters}
            {activeFilterCount > 0 && ` (${activeFilterCount})`}
          </button>
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label={t.sort}
          >
            <option value="recommended">{t.sort}</option>
            <option value="price-low">{m.sort[0]}</option>
            <option value="price-high">{m.sort[1]}</option>
            <option value="newest">{m.sort[2]}</option>
            <option value="oldest">{m.sort[3]}</option>
            <option value="mileage">{m.sort[4]}</option>
            <option value="engine">{m.sort[5]}</option>
          </select>
        </div>
      </div>
      <div className="listing-flags" aria-label={u.refine}>
        <button
          type="button"
          className={verifiedOnly ? 'active' : ''}
          onClick={onToggleVerified}
          aria-pressed={verifiedOnly}
        >
          <Check /> {m.verifiedOnly}
        </button>
        <button
          type="button"
          className={availableOnly ? 'active' : ''}
          onClick={onToggleAvailable}
          aria-pressed={availableOnly}
        >
          <CarFront /> {m.availableOnly}
        </button>
        <button
          type="button"
          className={latestOnly ? 'active' : ''}
          onClick={onToggleLatest}
          aria-pressed={latestOnly}
        >
          <Sparkles /> {m.latestOnly}
        </button>
        <button
          type="button"
          className={sellerType === 'Private' ? 'active' : ''}
          onClick={onTogglePrivate}
          aria-pressed={sellerType === 'Private'}
        >
          <User /> {m.privateOnly}
        </button>
      </div>
      {filtered.length ? (
        <div className={activeFilterCount ? 'car-grid list-view' : 'car-grid'}>
          {visibleCars.map((car) => (
            <article className="car-card" key={car.id}>
              <div className="photo">
                <Image
                  src={cardPhotoUrl(car.image)}
                  alt={`${car.make} ${car.model}`}
                  width={960}
                  height={600}
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  sizes="(max-width: 700px) 50vw, (max-width: 1100px) 42vw, 30vw"
                />
                <a
                  className="details-hitbox"
                  aria-label={`${u.details}: ${car.make} ${car.model}`}
                  href={carPagePath(car.id, lang)}
                  onClick={(event) => openListing(event, car)}
                />
                <span className="badge">
                  {car.listingReservedAt
                    ? lifecycle.reserved
                    : mode === 'rent'
                      ? m.rentalTerms
                      : localize(car.badge, dictionary.vocabulary)}
                </span>
                {car.sample && (
                  <span className="sample-badge">
                    {lang === 'fr'
                      ? 'Annonce exemple'
                      : lang === 'es'
                        ? 'Anuncio de muestra'
                        : lang === 'pt'
                          ? 'Anúncio de demonstração'
                          : 'Sample listing'}
                  </span>
                )}
                <button
                  className={saved.includes(car.id) ? 'heart on' : 'heart'}
                  aria-label={
                    lang === 'fr'
                      ? 'Ajouter aux favoris'
                      : lang === 'es'
                        ? 'Guardar vehículo'
                        : lang === 'pt'
                          ? 'Guardar automóvel'
                          : 'Save car'
                  }
                  onClick={() => onSave(car.id)}
                >
                  <Heart
                    fill={saved.includes(car.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
              <div className="card-body">
                <div className="car-title">
                  <div>
                    <p>
                      {car.year} · {localize(car.fuel, dictionary.vocabulary)} ·{' '}
                      {car.origin === 'abroad' ? m.abroad : m.local}
                    </p>
                    <h3>
                      {car.make} {car.model}
                    </h3>
                  </div>
                  <h4>
                    {mode === 'rent'
                      ? `${money(rentalRate(car), lang, currency, exchangeRates)}/${f.day}`
                      : money(car.price, lang, currency, exchangeRates)}
                  </h4>
                </div>
                <div className="meta">
                  <span>{numberFor(car.km, lang)} km</span>
                  <span>{localize(car.body, dictionary.vocabulary)}</span>
                  <span>
                    <MapPin /> {carPlace(car, dictionary.vocabulary)}
                  </span>
                  <span>
                    {Number(car.listedDaysAgo || 0) === 0
                      ? m.listedToday
                      : `${car.listedDaysAgo} ${
                          car.listedDaysAgo === 1 ? m.dayAgo : m.daysAgo
                        }`}
                  </span>
                </div>
                <div className="verified">
                  {mode === 'rent' ? (
                    <>
                      <Check /> {u.insurance}
                    </>
                  ) : car.verified && !car.sample ? (
                    <strong
                      className="listing-verified-badge"
                      title={lifecycle.reviewed}
                    >
                      <Check />
                      {lifecycle.verified}
                    </strong>
                  ) : (
                    localize(car.sellerType, dictionary.vocabulary)
                  )}
                  <span>
                    {mode === 'rent'
                      ? u.options
                      : `${
                          car.available === false
                            ? m.onDemand
                            : car.origin === 'abroad'
                              ? m.abroadAvailability
                              : m.localAvailability
                        } · ${localize(car.transmission, dictionary.vocabulary)} · ${car.drivetrain}`}
                  </span>
                </div>
                {car.origin === 'abroad' && (
                  <p className="import-note">{m.importNote}</p>
                )}
                <div className="card-actions">
                  <button
                    onClick={() => onCompare(car.id)}
                    className={
                      compare.includes(car.id) ? 'compare selected' : 'compare'
                    }
                  >
                    <GitCompareArrows />
                    {compare.includes(car.id) ? u.added : t.compare}
                  </button>
                  <button
                    className={
                      visibleCart.includes(car.id) ? 'view in-cart' : 'view'
                    }
                    onClick={() => onAddToCart(car.id)}
                    disabled={Boolean(car.listingReservedAt)}
                  >
                    {car.listingReservedAt
                      ? lifecycle.reserved
                      : visibleCart.includes(car.id)
                        ? u.inCart
                        : mode === 'rent'
                          ? u.book
                          : u.addCart}
                    <ShoppingCart />
                  </button>
                </div>
                <a
                  className="card-details"
                  href={carPagePath(car.id, lang)}
                  onClick={(event) => openListing(event, car)}
                >
                  {f.viewDetails} <ArrowRight />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty">
          <CarFront />
          <h3>{t.empty}</h3>
          <p>{t.emptySub}</p>
          <button onClick={reset}>{t.reset}</button>
        </div>
      )}
      {filtered.length > pageSize && (
        <nav className="pagination" aria-label={a.inventoryPages}>
          <button
            disabled={currentPage === 1}
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            aria-label={a.previousPage}
          >
            <ChevronLeft />
          </button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map(
            (number) => (
              <button
                key={number}
                className={currentPage === number ? 'active' : ''}
                onClick={() => setPage(number)}
                aria-current={currentPage === number ? 'page' : undefined}
              >
                {number}
              </button>
            ),
          )}
          <button
            disabled={currentPage === pageCount}
            onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            aria-label={a.nextPage}
          >
            <ChevronRight />
          </button>
        </nav>
      )}
    </div>
  );
}
