import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';
import { useState, type Ref } from 'react';
import { X } from 'lucide-react';
import {
  type Car,
  type Currency,
  type Lang,
  catalogBrands,
  citiesByCountry,
  compactMoney,
  convertFromXaf,
  convertToXaf,
  countryForCity,
  letters,
  localize,
  money,
} from '@/components/jfcars/config';
import type { CurrencyRates } from '@/lib/exchange-rates';
import { Filter, FilterSection } from './filter-controls';
import type { MarketplaceMode } from './header';

type FilterValues = {
  origin: string;
  country: string;
  importRegion: string;
  location: string;
  minPrice: string;
  maxPrice: string;
  minYear: string;
  body: string;
  fuel: string;
  engineMax: string;
  sellerType: string;
  maxKm: string;
  transmission: string;
  drivetrain: string;
  color: string;
  doors: string;
  seats: string;
};

function PriceRangeInputs({
  currency,
  rates,
  minPrice,
  maxPrice,
  minLabel,
  maxLabel,
  step,
  onMinCommit,
  onMaxCommit,
}: {
  currency: Currency;
  rates: CurrencyRates;
  minPrice: string;
  maxPrice: string;
  minLabel: string;
  maxLabel: string;
  step: number;
  onMinCommit: (value: string) => void;
  onMaxCommit: (value: string) => void;
}) {
  const displayValue = (value: string) => {
    if (value === 'Any') return '';
    const converted = convertFromXaf(Number(value), currency, rates);
    return currency === 'XAF' || currency === 'AOA'
      ? String(Math.round(converted))
      : converted.toFixed(2);
  };
  const [minDraft, setMinDraft] = useState(() => displayValue(minPrice));
  const [maxDraft, setMaxDraft] = useState(() => displayValue(maxPrice));
  const commit = (value: string, update: (next: string) => void) => {
    const amount = Number(value);
    update(
      value && Number.isFinite(amount) && amount >= 0
        ? String(convertToXaf(amount, currency, rates))
        : 'Any',
    );
  };

  return (
    <div className="custom-price-range">
      <label>
        {minLabel}
        <input
          type="number"
          min="0"
          step={step}
          value={minDraft}
          onChange={(event) => setMinDraft(event.target.value)}
          onBlur={() => commit(minDraft, onMinCommit)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </label>
      <label>
        {maxLabel}
        <input
          type="number"
          min="0"
          step={step}
          value={maxDraft}
          onChange={(event) => setMaxDraft(event.target.value)}
          onBlur={() => commit(maxDraft, onMaxCommit)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </label>
    </div>
  );
}

export function StorefrontFilters({
  lang,
  currency,
  currencyCode,
  exchangeRates,
  mode,
  mobileFilters,
  onClose,
  reset,
  filterPanelRef,
  filterCloseRef,
  brand,
  chooseBrand,
  modeInventory,
  directoryBrands,
  resultCount,
  filters,
  onFilterChange,
}: {
  lang: Lang;
  currency: Currency;
  currencyCode: string;
  exchangeRates: CurrencyRates;
  mode: MarketplaceMode;
  mobileFilters: boolean;
  onClose: () => void;
  reset: () => void;
  filterPanelRef: Ref<HTMLElement>;
  filterCloseRef: Ref<HTMLButtonElement>;
  brand: string;
  chooseBrand: (value: string) => void;
  modeInventory: Car[];
  directoryBrands: ReturnType<typeof catalogBrands>;
  resultCount: number;
  filters: FilterValues;
  onFilterChange: (changes: Partial<FilterValues>) => void;
}) {
  const dictionary = useStorefrontDictionary();
  const {
    origin,
    country,
    importRegion,
    location,
    minPrice,
    maxPrice,
    minYear,
    body,
    fuel,
    engineMax,
    sellerType,
    maxKm,
    transmission,
    drivetrain,
    color,
    doors,
    seats,
  } = filters;
  const t = dictionary.copy,
    a = dictionary.accessibilityCopy,
    f = dictionary.flowCopy,
    m = dictionary.marketCopy;
  const priceInputStep =
    currency === 'XAF'
      ? mode === 'rent'
        ? 1000
        : 100000
      : currency === 'AOA'
        ? mode === 'rent'
          ? 1000
          : 100000
        : mode === 'rent'
          ? 5
          : 500;
  const locationFilterCount = [
    mode !== 'rent' ? origin : 'Any',
    country,
    mode !== 'rent' ? importRegion : 'Any',
    location,
  ].filter((value) => value !== 'Any').length;
  const essentialsFilterCount = [
    minPrice,
    maxPrice,
    minYear,
    body,
    fuel,
  ].filter((value) => value !== 'Any').length;
  const specificationsFilterCount = [
    engineMax,
    sellerType,
    maxKm,
    transmission,
    drivetrain,
    color,
    doors,
    seats,
  ].filter((value) => value !== 'Any').length;
  const priceFilterSummary = (() => {
    const suffix = mode === 'rent' ? `/${f.day}` : '';
    if (minPrice !== 'Any' && maxPrice !== 'Any')
      return `${money(Number(minPrice), lang, currency, exchangeRates)} – ${money(Number(maxPrice), lang, currency, exchangeRates)}${suffix}`;
    if (minPrice !== 'Any')
      return `≥ ${money(Number(minPrice), lang, currency, exchangeRates)}${suffix}`;
    if (maxPrice !== 'Any')
      return `≤ ${money(Number(maxPrice), lang, currency, exchangeRates)}${suffix}`;
    return '';
  })();
  return (
    <aside
      ref={filterPanelRef}
      id="market-filters"
      className={mobileFilters ? 'filters open' : 'filters'}
      role={mobileFilters ? 'dialog' : undefined}
      aria-modal={mobileFilters || undefined}
      aria-label={t.filters}
    >
      <div className="filter-head">
        <h2>{t.filters}</h2>
        <button type="button" className="filter-reset" onClick={reset}>
          {t.reset}
        </button>
        <button
          ref={filterCloseRef}
          type="button"
          className="filter-close"
          onClick={onClose}
          aria-label={a.closeFilters}
        >
          <X />
        </button>
      </div>
      <FilterSection title={m.browse} activeCount={brand === 'All' ? 0 : 1}>
        <div className="directory-title">
          <span>
            {modeInventory.filter((c) => !c.hidden).length} {m.listings}
          </span>
        </div>
        <div className="az-grid">
          {letters.map((l) => (
            <button
              type="button"
              key={l}
              disabled={!directoryBrands.some((b) => b.name.startsWith(l))}
              onClick={() => {
                const match = directoryBrands.find((b) => b.name.startsWith(l));
                if (match) chooseBrand(match.name);
              }}
              aria-label={`${m.browse}: ${l}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="brand-list">
          <button
            type="button"
            className={brand === 'All' ? 'active' : ''}
            onClick={() => chooseBrand('All')}
            aria-pressed={brand === 'All'}
          >
            <span>{m.allBrands}</span>
            <b>{modeInventory.filter((c) => !c.hidden).length}</b>
          </button>
          {directoryBrands.map((b) => (
            <button
              type="button"
              key={b.name}
              className={brand === b.name ? 'active' : ''}
              onClick={() => chooseBrand(b.name)}
              aria-pressed={brand === b.name}
            >
              <span>{b.name}</span>
              <b>{b.count}</b>
            </button>
          ))}
        </div>
      </FilterSection>
      <FilterSection
        title={m.locationGroup}
        activeCount={locationFilterCount}
        defaultOpen
      >
        {mode !== 'rent' && (
          <Filter
            key="source"
            title={m.source}
            value={origin}
            set={(value) => {
              onFilterChange({
                origin: value,
                ...(value === 'local' ? { importRegion: 'Any' } : {}),
                ...(value === 'abroad'
                  ? { country: 'Any', location: 'Any' }
                  : {}),
              });
            }}
            values={['Any', 'local', 'abroad']}
            labels={[t.any, m.local, m.abroad]}
            defaultOpen
          />
        )}
        {(mode === 'rent' || origin !== 'abroad') && (
          <Filter
            key="country"
            title={m.country}
            value={country}
            set={(value) => {
              onFilterChange({
                country: value,
                ...(value !== 'Any'
                  ? { origin: 'local', importRegion: 'Any' }
                  : {}),
                ...(location !== 'Any' &&
                value !== 'Any' &&
                !citiesByCountry[value]?.includes(location)
                  ? { location: 'Any' }
                  : {}),
              });
            }}
            values={[
              'Any',
              'Republic of the Congo',
              'Angola',
              'Cameroon',
              'Gabon',
              'DR Congo',
            ]}
            labels={[
              t.any,
              ...[
                'Republic of the Congo',
                'Angola',
                'Cameroon',
                'Gabon',
                'DR Congo',
              ].map((value) => localize(value, dictionary.vocabulary)),
            ]}
          />
        )}
        {mode !== 'rent' && origin !== 'local' && (
          <Filter
            key="import-region"
            title={m.importRegion}
            value={importRegion}
            set={(value) => {
              onFilterChange({
                importRegion: value,
                ...(value !== 'Any'
                  ? { origin: 'abroad', country: 'Any', location: 'Any' }
                  : {}),
              });
            }}
            values={['Any', 'Europe', 'Asia', 'America']}
            labels={[
              t.any,
              ...['Europe', 'Asia', 'America'].map((value) =>
                localize(value, dictionary.vocabulary),
              ),
            ]}
          />
        )}
        {(mode === 'rent' || origin !== 'abroad') && (
          <Filter
            key="location"
            title={m.location}
            value={location}
            set={(value) => {
              onFilterChange({
                location: value,
                ...(value !== 'Any'
                  ? {
                      origin: 'local',
                      importRegion: 'Any',
                      country: countryForCity(value) || 'Any',
                    }
                  : {}),
              });
            }}
            values={[
              'Any',
              ...(country === 'Any'
                ? Object.values(citiesByCountry).flat()
                : citiesByCountry[country] || []),
            ]}
            labels={[
              t.any,
              ...(country === 'Any'
                ? Object.values(citiesByCountry).flat()
                : citiesByCountry[country] || []),
            ]}
          />
        )}
      </FilterSection>
      <FilterSection
        title={m.essentialsGroup}
        activeCount={essentialsFilterCount}
        defaultOpen
      >
        <Filter
          key={`price-${mode}`}
          title={mode === 'rent' ? m.dailyPrice : t.price}
          value={maxPrice}
          set={(value) => onFilterChange({ maxPrice: value })}
          values={
            mode === 'rent'
              ? ['Any', '30000', '40000', '50000', '60000']
              : ['Any', '15000000', '20000000', '25000000', '30000000']
          }
          labels={
            mode === 'rent'
              ? [
                  t.any,
                  ...[30000, 40000, 50000, 60000].map(
                    (amount) =>
                      `${compactMoney(amount, lang, currency, exchangeRates)}/${f.day}`,
                  ),
                ]
              : [
                  t.any,
                  ...[15000000, 20000000, 25000000, 30000000].map((amount) =>
                    compactMoney(amount, lang, currency, exchangeRates),
                  ),
                ]
          }
          defaultOpen
          active={minPrice !== 'Any' || maxPrice !== 'Any'}
          summary={priceFilterSummary}
        >
          <PriceRangeInputs
            key={`${currency}:${mode}:${minPrice}:${maxPrice}:${exchangeRates[currency]}`}
            currency={currency}
            rates={exchangeRates}
            minPrice={minPrice}
            maxPrice={maxPrice}
            minLabel={`${m.minPrice.replace('FCFA', currencyCode)}${mode === 'rent' ? ` / ${f.day}` : ''}`}
            maxLabel={`${m.maxPrice.replace('FCFA', currencyCode)}${mode === 'rent' ? ` / ${f.day}` : ''}`}
            step={priceInputStep}
            onMinCommit={(value) => onFilterChange({ minPrice: value })}
            onMaxCommit={(value) => onFilterChange({ maxPrice: value })}
          />
        </Filter>
        <Filter
          key="year"
          title={m.year}
          value={minYear}
          set={(value) => onFilterChange({ minYear: value })}
          values={['Any', '2024', '2023', '2022', '2020']}
          labels={[t.any, '2024', '2023', '2022', '2020']}
        />
        <Filter
          key="body"
          title={t.body}
          value={body}
          set={(value) => onFilterChange({ body: value })}
          values={[
            'Any',
            'SUV',
            'Sedan',
            'Hatchback',
            'Wagon',
            'Coupe',
            'Pickup',
            'Van',
          ]}
          labels={[
            t.any,
            'SUV',
            ...['Sedan', 'Hatchback', 'Wagon', 'Coupe', 'Pickup', 'Van'].map(
              (value) => localize(value, dictionary.vocabulary),
            ),
          ]}
        />
        <Filter
          key="fuel"
          title={t.fuel}
          value={fuel}
          set={(value) => onFilterChange({ fuel: value })}
          values={['Any', 'Electric', 'Hybrid', 'Petrol', 'Diesel']}
          labels={[
            t.any,
            ...['Electric', 'Hybrid', 'Petrol', 'Diesel'].map((value) =>
              localize(value, dictionary.vocabulary),
            ),
          ]}
        />
      </FilterSection>
      <FilterSection
        title={m.specificationsGroup}
        activeCount={specificationsFilterCount}
      >
        <Filter
          key="engine"
          title={m.engine}
          value={engineMax}
          set={(value) => onFilterChange({ engineMax: value })}
          values={['Any', '1.6', '2', '3', '4']}
          labels={[t.any, '≤ 1.6 L', '≤ 2.0 L', '≤ 3.0 L', '≤ 4.0 L']}
        />
        <Filter
          key="seller"
          title={m.sellerType}
          value={sellerType}
          set={(value) => onFilterChange({ sellerType: value })}
          values={['Any', 'Dealer', 'Private']}
          labels={[
            t.any,
            localize('Dealer', dictionary.vocabulary),
            localize('Private', dictionary.vocabulary),
          ]}
        />
        <Filter
          key="mileage"
          title={m.mileage}
          value={maxKm}
          set={(value) => onFilterChange({ maxKm: value })}
          values={['Any', '20000', '40000', '60000']}
          labels={[t.any, '≤20k', '≤40k', '≤60k']}
        />
        <Filter
          key="transmission"
          title={m.transmission}
          value={transmission}
          set={(value) => onFilterChange({ transmission: value })}
          values={['Any', 'Automatic', 'Manual']}
          labels={[
            t.any,
            localize('Automatic', dictionary.vocabulary),
            localize('Manual', dictionary.vocabulary),
          ]}
        />
        <Filter
          key="drivetrain"
          title={m.drivetrain}
          value={drivetrain}
          set={(value) => onFilterChange({ drivetrain: value })}
          values={['Any', 'FWD', 'RWD', 'AWD']}
          labels={[t.any, 'FWD', 'RWD', 'AWD']}
        />
        <Filter
          key="color"
          title={m.color}
          value={color}
          set={(value) => onFilterChange({ color: value })}
          values={['Any', 'Black', 'White', 'Silver', 'Blue', 'Yellow', 'Sage']}
          labels={[
            t.any,
            ...['Black', 'White', 'Silver', 'Blue', 'Yellow', 'Sage'].map(
              (value) => localize(value, dictionary.vocabulary),
            ),
          ]}
        />
        <Filter
          key="doors"
          title={m.doors}
          value={doors}
          set={(value) => onFilterChange({ doors: value })}
          values={['Any', '2', '4', '5']}
          labels={[t.any, '2', '4', '5']}
        />
        <Filter
          key="seats"
          title={m.seats}
          value={seats}
          set={(value) => onFilterChange({ seats: value })}
          values={['Any', '2', '5', '7']}
          labels={[t.any, '2', '5', '7']}
        />
      </FilterSection>
      <button type="button" className="show-results" onClick={onClose}>
        {m.show} {resultCount} {m.cars}
      </button>
    </aside>
  );
}
