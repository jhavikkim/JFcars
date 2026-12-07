'use client';

import { defaultStorefrontTheme } from '@/lib/storefront-content';
import {
  StorefrontHeader,
  type MarketplaceMode,
  type StorefrontPage,
  type StorefrontPanel,
} from './storefront/header';
import { StorefrontHero } from './storefront/hero';
import { StorefrontResults } from './storefront/results';
import { StorefrontFooter } from './storefront/footer';
import { StorefrontFilters } from './storefront/filters';
import type { AdminPersistenceStatus } from '@/components/jfcars/admin';
import {
  type CSSProperties,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowRight,
  CarFront,
  Cog,
  GitCompareArrows,
  KeyRound,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import {
  type Lang,
  type Currency,
  type Car,
  type UserAccount,
  type PartRequest,
  type SellerInquiry,
  type SellRequest,
  type StorefrontContent,
  type AuthSession,
  type OrderRecord,
  VEHICLE_SELLING_ENABLED,
  brands,
  catalogBrands,
  money,
  compactMoney,
  currencyRateDate,
  xafPerCurrency,
  isCurrency,
  rentalRate,
  localize,
  citiesByCountry,
  countryForCity,
} from '@/components/jfcars/config';
import { whatsappHref } from '@/lib/contact';
import { isPageLanguage, pageLanguageCookie } from '@/lib/page-language';
import { loadDictionary, type StorefrontDictionary } from './locales';
import { StorefrontLocale } from './storefront-locale';
import { vehicleMatchesQuery } from './storefront-helpers';
import { isSellerListingVisible } from '@/lib/listing-launch';
import { sellerListingCopy } from './seller-listing-copy';
import {
  isExchangeRateSnapshot,
  type ExchangeRateSnapshot,
} from '@/lib/exchange-rates';

function LayerLoading({ label }: { label: string }) {
  return (
    <div className="lazy-layer-loading" aria-live="polite" aria-busy="true">
      <span aria-hidden="true" />
      <b>{label}</b>
    </div>
  );
}

export default function JFCarsApp({
  initialStorefrontContent = {},
  initialInventory,
  initialLanguage,
  initialDictionary,
  initialQuery,
  initialMode,
  initialPage,
  showSamples = false,
}: {
  initialStorefrontContent?: StorefrontContent;
  initialInventory: Car[];
  initialLanguage: Lang;
  initialDictionary: StorefrontDictionary;
  initialQuery: string;
  initialMode: MarketplaceMode;
  initialPage: StorefrontPage;
  showSamples?: boolean;
}) {
  const [{ lang, dictionary }, setLocale] = useState({
      lang: initialLanguage,
      dictionary: initialDictionary,
    }),
    [currency, setCurrency] = useState<Currency>('XAF'),
    [query, setQuery] = useState(initialQuery),
    [body, setBody] = useState('Any'),
    [fuel, setFuel] = useState('Any'),
    [minPrice, setMinPrice] = useState('Any'),
    [maxPrice, setMaxPrice] = useState('Any'),
    [minYear, setMinYear] = useState('Any'),
    [location, setLocation] = useState('Any'),
    [origin, setOrigin] = useState('Any'),
    [country, setCountry] = useState('Any'),
    [importRegion, setImportRegion] = useState('Any'),
    [engineMax, setEngineMax] = useState('Any'),
    [sellerType, setSellerType] = useState('Any'),
    [verifiedOnly, setVerifiedOnly] = useState(false),
    [availableOnly, setAvailableOnly] = useState(false),
    [latestOnly, setLatestOnly] = useState(false),
    [color, setColor] = useState('Any'),
    [transmission, setTransmission] = useState('Any'),
    [drivetrain, setDrivetrain] = useState('Any'),
    [maxKm, setMaxKm] = useState('Any'),
    [doors, setDoors] = useState('Any'),
    [seats, setSeats] = useState('Any'),
    [sort, setSort] = useState('recommended'),
    [page, setPage] = useState(1);
  const [saved, setSaved] = useState<number[]>([]),
    [compare, setCompare] = useState<number[]>([]),
    [compareOpen, setCompareOpen] = useState(false),
    [selectedCar, setSelectedCar] = useState<Car | null>(null),
    [cart, setCart] = useState<number[]>([]),
    [rentalCart, setRentalCart] = useState<number[]>([]),
    [inventory, setInventory] = useState<Car[]>(initialInventory),
    [mobileFilters, setMobileFilters] = useState(false),
    [mode, setMode] = useState<MarketplaceMode>(initialMode),
    [heroVisible, setHeroVisible] = useState(
      !initialQuery && initialMode === 'buy' && initialPage === 'market',
    ),
    [, setGalleryFocus] = useState(false),
    [sitePage, setSitePage] = useState<StorefrontPage>(initialPage),
    [brand, setBrand] = useState('All'),
    [model, setModel] = useState('All'),
    [panel, setPanel] = useState<StorefrontPanel | null>(null),
    [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin'),
    [verificationStatus, setVerificationStatus] = useState<
      'success' | 'invalid' | null
    >(null),
    [user, setUser] = useState<UserAccount | null>(null),
    [partRequests, setPartRequests] = useState<PartRequest[]>([]),
    [sellerInquiries, setSellerInquiries] = useState<SellerInquiry[]>([]),
    [sellRequests, setSellRequests] = useState<SellRequest[]>([]),
    [accountPartRequestCount, setAccountPartRequestCount] = useState(0),
    [storefrontContent, setStorefrontContent] = useState<StorefrontContent>(
      initialStorefrontContent,
    ),
    [authenticated, setAuthenticated] = useState(false),
    [isAdmin, setIsAdmin] = useState(false),
    [remoteReady, setRemoteReady] = useState(false),
    [accountReady, setAccountReady] = useState(false),
    [adminRevision, setAdminRevision] = useState(0),
    [marketplaceRevision, setMarketplaceRevision] = useState(0),
    [adminSyncStatus, setAdminSyncStatus] =
      useState<AdminPersistenceStatus>('saved'),
    [adminSyncError, setAdminSyncError] = useState(false),
    [adminSyncConflict, setAdminSyncConflict] = useState(false),
    [userOrders, setUserOrders] = useState<OrderRecord[]>([]),
    [orders, setOrders] = useState<OrderRecord[]>([]),
    [sellOpen, setSellOpen] = useState(false),
    [openSellerListings, setOpenSellerListings] = useState(false),
    [infoTopic, setInfoTopic] = useState<'help' | null>(null),
    [persistenceReady, setPersistenceReady] = useState(false);
  const [exchangeRateSnapshot, setExchangeRateSnapshot] =
    useState<ExchangeRateSnapshot>({
      base: 'XAF',
      rates: xafPerCurrency,
      asOf: currencyRateDate,
      rateDates: {},
      source: 'bundled-reference',
      live: false,
    });
  const filterPanelRef = useRef<HTMLElement>(null);
  const filterCloseRef = useRef<HTMLButtonElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const adminSyncInFlightRef = useRef(false);
  const adminSyncQueuedRef = useRef(false);
  const adminSyncConflictRef = useRef(false);
  const inventoryRef = useRef(inventory);
  const storefrontContentRef = useRef(storefrontContent);
  const marketplaceRevisionRef = useRef(marketplaceRevision);
  useEffect(() => {
    let active = true;
    void fetch('/api/exchange-rates', {
      headers: { accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) return null;
        const payload: unknown = await response.json();
        return isExchangeRateSnapshot(payload) ? payload : null;
      })
      .then((snapshot) => {
        if (active && snapshot) setExchangeRateSnapshot(snapshot);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const exchangeRates = exchangeRateSnapshot.rates;
  const t = dictionary.copy,
    u = dictionary.ui,
    m = dictionary.marketCopy,
    f = dictionary.flowCopy;
  const loadingLabel = {
    en: 'Loading…',
    fr: 'Chargement…',
    es: 'Cargando…',
    pt: 'A carregar…',
  }[lang];
  const pendingLanguage = useRef(initialLanguage);
  const applyLanguage = useCallback(
    async (next: Lang) => {
      pendingLanguage.current = next;
      try {
        const nextDictionary =
          next === initialLanguage
            ? initialDictionary
            : await loadDictionary(next);
        if (next !== pendingLanguage.current) return false;
        setLocale({ lang: next, dictionary: nextDictionary });
        document.cookie = `${pageLanguageCookie}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`;
        return true;
      } catch {
        return false;
      }
    },
    [initialDictionary, initialLanguage],
  );
  const changeLanguage = async (next: Lang) => {
    if (!(await applyLanguage(next))) return;
    setUser((current) =>
      current ? { ...current, preferredLanguage: next } : current,
    );
  };
  const changeCurrency = (next: Currency) => {
    setCurrency(next);
    setUser((current) =>
      current ? { ...current, preferredCurrency: next } : current,
    );
  };

  const currencyCode = (
    {
      XAF: 'FCFA',
      USD: 'US$',
      EUR: '€',
      AOA: 'Kz',
    } satisfies Record<Currency, string>
  )[currency];
  const currencyRateLabel = new Intl.DateTimeFormat(
    lang === 'pt'
      ? 'pt-AO'
      : lang === 'fr'
        ? 'fr-FR'
        : lang === 'es'
          ? 'es-ES'
          : 'en-GB',
    { dateStyle: 'medium', timeZone: 'UTC' },
  ).format(new Date(`${exchangeRateSnapshot.asOf}T12:00:00Z`));
  const currencyDisclosure = exchangeRateSnapshot.live
    ? lang === 'fr'
      ? `Conversion indicative · taux quotidiens actualisés le ${currencyRateLabel}. Le vendeur confirme le montant final.`
      : lang === 'es'
        ? `Conversión indicativa · tipos diarios actualizados el ${currencyRateLabel}. El vendedor confirma el importe final.`
        : lang === 'pt'
          ? `Conversão indicativa · taxas diárias atualizadas em ${currencyRateLabel}. O vendedor confirma o valor final.`
          : `Indicative conversion · daily rates updated ${currencyRateLabel}. The seller confirms the final amount.`
    : lang === 'fr'
      ? `Conversion indicative · dernière référence vérifiée le ${currencyRateLabel}. Mise à jour en direct temporairement indisponible.`
      : lang === 'es'
        ? `Conversión indicativa · última referencia verificada el ${currencyRateLabel}. La actualización en directo no está disponible temporalmente.`
        : lang === 'pt'
          ? `Conversão indicativa · última referência verificada em ${currencyRateLabel}. A atualização em direto está temporariamente indisponível.`
          : `Indicative conversion · last verified ${currencyRateLabel}. Live update is temporarily unavailable.`;

  const modeInventory = useMemo(
    () =>
      inventory.filter(
        (car) =>
          (showSamples || !car.sample) &&
          (mode !== 'rent' ||
            ((car.origin || 'local') === 'local' &&
              car.rentable === true &&
              car.available !== false &&
              rentalRate(car) > 0)),
      ),
    [inventory, mode, showSamples],
  );
  const directoryBrands = useMemo(
    () => catalogBrands(modeInventory),
    [modeInventory],
  );
  useEffect(() => {
    if (!mobileFilters) return;
    const filterTrigger = filterButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    const desktopQuery = window.matchMedia('(min-width: 901px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileFilters(false);
    };
    const handleDrawerKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileFilters(false);
        return;
      }
      if (event.key !== 'Tab' || !filterPanelRef.current) return;
      const focusable = Array.from(
        filterPanelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.body.style.overflow = 'hidden';
    filterCloseRef.current?.focus();
    window.addEventListener('keydown', handleDrawerKeys);
    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleDrawerKeys);
      desktopQuery.removeEventListener('change', closeOnDesktop);
      filterTrigger?.focus();
    };
  }, [mobileFilters]);
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      const hasUrlLang = isPageLanguage(urlLang);
      try {
        const raw =
          window.localStorage.getItem('jfcars-store-v5') ||
          window.localStorage.getItem('jfcars-store-v4');
        if (raw) {
          const data = JSON.parse(raw) as {
            lang?: Lang;
            currency?: Currency;
            cart?: number[];
            rentalCart?: number[];
            saved?: number[];
          };
          if (
            !hasUrlLang &&
            initialLanguage === 'en' &&
            isPageLanguage(data.lang) &&
            data.lang !== initialLanguage
          )
            void applyLanguage(data.lang);
          if (isCurrency(data.currency)) setCurrency(data.currency);
          if (Array.isArray(data.cart)) setCart(data.cart);
          if (Array.isArray(data.rentalCart)) setRentalCart(data.rentalCart);
          if (Array.isArray(data.saved)) setSaved(data.saved);
        }
      } catch {
        window.localStorage.removeItem('jfcars-store-v5');
      }
      if (!active) return;
      const applyParam = (key: string, setter: (value: string) => void) => {
        const value = params.get(key);
        if (value) setter(value);
      };
      const urlCurrency = params.get('currency');
      const hasUrlCurrency = isCurrency(urlCurrency);
      if (hasUrlCurrency) setCurrency(urlCurrency);
      const requestedView = params.get('view');
      const verified = params.get('emailVerified');
      if (verified === 'success' || verified === 'invalid') {
        setVerificationStatus(verified);
        setAuthMode('signin');
        setPanel('auth');
      }
      if (
        requestedView === 'ebuy' ||
        requestedView === 'gallery' ||
        requestedView === 'about' ||
        requestedView === 'contact'
      ) {
        setSitePage(requestedView);
        setHeroVisible(false);
      }
      const urlMode = params.get('mode');
      if (urlMode === 'buy' || urlMode === 'rent' || urlMode === 'parts') {
        setMode(urlMode);
        setHeroVisible(false);
      }
      applyParam('q', setQuery);
      applyParam('make', setBrand);
      applyParam('model', setModel);
      applyParam('body', setBody);
      applyParam('fuel', setFuel);
      applyParam('minPrice', setMinPrice);
      applyParam('price', setMaxPrice);
      applyParam('year', setMinYear);
      const urlSource = params.get('source');
      const urlCountry = params.get('country');
      const urlRegion = params.get('region');
      const urlCity = params.get('city');
      if (urlCountry || urlCity) {
        const validCountry =
          urlCountry && citiesByCountry[urlCountry] ? urlCountry : null;
        const inferredCountry = countryForCity(urlCity || '') || null;
        const validCity =
          urlCity &&
          inferredCountry &&
          (!validCountry || inferredCountry === validCountry)
            ? urlCity
            : 'Any';
        setOrigin('local');
        setCountry(validCountry || inferredCountry || 'Any');
        setLocation(validCity);
        setImportRegion('Any');
      } else if (urlRegion) {
        setOrigin('abroad');
        setImportRegion(urlRegion);
        setCountry('Any');
        setLocation('Any');
      } else if (urlSource === 'local' || urlSource === 'abroad') {
        setOrigin(urlSource);
      }
      if (urlMode === 'rent') {
        setOrigin('local');
        setImportRegion('Any');
      }
      applyParam('engine', setEngineMax);
      applyParam('seller', setSellerType);
      applyParam('color', setColor);
      applyParam('gearbox', setTransmission);
      applyParam('drive', setDrivetrain);
      applyParam('mileage', setMaxKm);
      applyParam('doors', setDoors);
      applyParam('seats', setSeats);
      applyParam('sort', setSort);
      setVerifiedOnly(params.get('verified') === '1');
      setAvailableOnly(params.get('available') === '1');
      setLatestOnly(params.get('latest') === '1');
      if (
        Array.from(params.keys()).some((key) =>
          [
            'q',
            'make',
            'model',
            'body',
            'fuel',
            'minPrice',
            'price',
            'year',
            'source',
            'country',
            'region',
            'city',
            'engine',
            'seller',
            'verified',
            'available',
            'latest',
          ].includes(key),
        )
      )
        setHeroVisible(false);
      setPersistenceReady(true);

      const [sessionResult, marketplaceResult] = await Promise.allSettled([
        fetch('/api/session', { cache: 'no-store' }).then((response) => {
          if (!response.ok) throw new Error('Session unavailable');
          return response.json() as Promise<AuthSession>;
        }),
        fetch('/api/marketplace', { cache: 'no-store' }).then((response) => {
          if (!response.ok) throw new Error('Marketplace unavailable');
          return response.json() as Promise<{
            inventory: Car[] | null;
            partRequests: PartRequest[];
            sellerInquiries: SellerInquiry[];
            sellRequests: SellRequest[];
            storefrontContent: StorefrontContent;
            revision: number;
          }>;
        }),
      ]);
      if (!active) return;
      const loadedInventoryForSession =
        marketplaceResult.status === 'fulfilled' &&
        Array.isArray(marketplaceResult.value.inventory)
          ? marketplaceResult.value.inventory
          : initialInventory;
      const requestedCarId = Number(params.get('car'));
      if (Number.isInteger(requestedCarId) && requestedCarId > 0) {
        const requestedCar = loadedInventoryForSession.find(
          (car) =>
            car.id === requestedCarId &&
            !car.hidden &&
            isSellerListingVisible(car),
        );
        if (requestedCar) setSelectedCar(requestedCar);
      }

      if (marketplaceResult.status === 'fulfilled') {
        const data = marketplaceResult.value;
        const loadedInventory = loadedInventoryForSession;
        if (Array.isArray(data.inventory)) setInventory(data.inventory);
        setAdminSyncStatus('saved');
        const liveIds = new Set(
          loadedInventory.filter((car) => !car.hidden).map((car) => car.id),
        );
        const rentableIds = new Set(
          loadedInventory
            .filter(
              (car) =>
                !car.hidden &&
                (car.origin || 'local') === 'local' &&
                car.rentable === true &&
                car.available !== false &&
                rentalRate(car) > 0,
            )
            .map((car) => car.id),
        );
        setCart((current) => current.filter((id) => liveIds.has(id)));
        setRentalCart((current) => current.filter((id) => rentableIds.has(id)));
        setSaved((current) => current.filter((id) => liveIds.has(id)));
        setCompare((current) => current.filter((id) => liveIds.has(id)));
        if (urlMode === 'rent') {
          const requestedBrand = params.get('make');
          const requestedModel = params.get('model');
          const matchingRentals = loadedInventory.filter((car) =>
            rentableIds.has(car.id),
          );
          const validBrand =
            !requestedBrand ||
            matchingRentals.some((car) =>
              car.make.toLowerCase().includes(requestedBrand.toLowerCase()),
            );
          const validModel =
            !requestedModel ||
            matchingRentals.some(
              (car) =>
                car.model === requestedModel &&
                (!requestedBrand ||
                  car.make
                    .toLowerCase()
                    .includes(requestedBrand.toLowerCase())),
            );
          if (!validBrand) setBrand('All');
          if (!validBrand || !validModel) setModel('All');
        }
        if (Array.isArray(data.partRequests))
          setPartRequests(data.partRequests);
        if (Array.isArray(data.sellerInquiries))
          setSellerInquiries(data.sellerInquiries);
        if (Array.isArray(data.sellRequests))
          setSellRequests(data.sellRequests);
        if (data.storefrontContent)
          setStorefrontContent(data.storefrontContent);
        if (Number.isInteger(data.revision) && data.revision >= 0)
          setMarketplaceRevision(data.revision);
        setRemoteReady(true);
      }

      if (sessionResult.status === 'fulfilled') {
        const session = sessionResult.value;
        setAuthenticated(session.authenticated);
        setIsAdmin(session.isAdmin);
        setUser(session.user);
        if (session.authenticated) {
          try {
            const response = await fetch('/api/account', { cache: 'no-store' });
            if (response.ok) {
              const account = (await response.json()) as {
                user?: UserAccount;
                cart?: number[];
                rentalCart?: number[];
                saved?: number[];
                orders?: OrderRecord[];
                partRequestCount?: number;
              };
              if (!active) return;
              if (account.user) {
                setUser(account.user);
                if (
                  !hasUrlLang &&
                  account.user.preferredLanguage &&
                  ['en', 'fr', 'es', 'pt'].includes(
                    account.user.preferredLanguage,
                  )
                )
                  if (
                    pendingLanguage.current === initialLanguage &&
                    account.user.preferredLanguage !== pendingLanguage.current
                  )
                    void applyLanguage(account.user.preferredLanguage);
                if (
                  !hasUrlCurrency &&
                  isCurrency(account.user.preferredCurrency)
                )
                  setCurrency(account.user.preferredCurrency);
              }
              if (Array.isArray(account.cart))
                setCart((current) =>
                  Array.from(new Set([...current, ...account.cart!])),
                );
              if (Array.isArray(account.rentalCart))
                setRentalCart((current) =>
                  Array.from(
                    new Set([...current, ...account.rentalCart!]),
                  ).filter((id) =>
                    loadedInventoryForSession.some(
                      (car) =>
                        car.id === id &&
                        !car.hidden &&
                        (car.origin || 'local') === 'local' &&
                        car.rentable === true &&
                        car.available !== false &&
                        rentalRate(car) > 0,
                    ),
                  ),
                );
              if (Array.isArray(account.saved))
                setSaved((current) =>
                  Array.from(new Set([...current, ...account.saved!])),
                );
              if (Array.isArray(account.orders)) setUserOrders(account.orders);
              if (Number.isFinite(account.partRequestCount))
                setAccountPartRequestCount(Number(account.partRequestCount));
            }
          } catch {
            // Device-local selections remain available if account sync is offline.
          }
        }
        if (session.isAdmin) {
          try {
            const response = await fetch('/api/admin', { cache: 'no-store' });
            if (response.ok) {
              const data = (await response.json()) as {
                orders?: OrderRecord[];
              };
              if (active && Array.isArray(data.orders)) setOrders(data.orders);
            }
          } catch {
            // The storefront remains usable if Admin reporting is unavailable.
          }
        }
      }
      if (active) setAccountReady(true);
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, [applyLanguage, initialInventory, initialLanguage]);
  useEffect(() => {
    inventoryRef.current = inventory;
    storefrontContentRef.current = storefrontContent;
    marketplaceRevisionRef.current = marketplaceRevision;
  }, [inventory, marketplaceRevision, storefrontContent]);
  useEffect(() => {
    document.documentElement.lang = lang;
    if (!persistenceReady) return;
    window.localStorage.setItem(
      'jfcars-store-v5',
      JSON.stringify({
        lang,
        currency,
        cart,
        rentalCart,
        saved,
      }),
    );
  }, [lang, currency, cart, rentalCart, saved, persistenceReady]);
  useEffect(() => {
    const reloadFromHistory = () => window.location.reload();
    window.addEventListener('popstate', reloadFromHistory);
    return () => window.removeEventListener('popstate', reloadFromHistory);
  }, []);
  useEffect(() => {
    if (!persistenceReady) return;
    const params = new URLSearchParams();
    const add = (key: string, value: string, empty: string) => {
      if (value !== empty) params.set(key, value);
    };
    add('lang', lang, 'en');
    add('currency', currency, 'XAF');
    add('mode', mode, 'buy');
    add('q', query, '');
    add('make', brand, 'All');
    add('model', model, 'All');
    add('body', body, 'Any');
    add('fuel', fuel, 'Any');
    add('minPrice', minPrice, 'Any');
    add('price', maxPrice, 'Any');
    add('year', minYear, 'Any');
    add('source', origin, 'Any');
    add('country', country, 'Any');
    add('region', importRegion, 'Any');
    add('city', location, 'Any');
    add('engine', engineMax, 'Any');
    add('seller', sellerType, 'Any');
    add('color', color, 'Any');
    add('gearbox', transmission, 'Any');
    add('drive', drivetrain, 'Any');
    add('mileage', maxKm, 'Any');
    add('doors', doors, 'Any');
    add('seats', seats, 'Any');
    add('sort', sort, 'recommended');
    add('view', sitePage, 'market');
    if (selectedCar) params.set('car', String(selectedCar.id));
    if (verifiedOnly) params.set('verified', '1');
    if (availableOnly) params.set('available', '1');
    if (latestOnly) params.set('latest', '1');
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`,
    );
  }, [
    persistenceReady,
    lang,
    currency,
    mode,
    query,
    brand,
    model,
    body,
    fuel,
    minPrice,
    maxPrice,
    minYear,
    origin,
    country,
    importRegion,
    location,
    engineMax,
    sellerType,
    verifiedOnly,
    availableOnly,
    latestOnly,
    color,
    transmission,
    drivetrain,
    maxKm,
    doors,
    seats,
    sort,
    sitePage,
    selectedCar,
  ]);
  useEffect(() => {
    if (!authenticated || !accountReady || !user) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void fetch('/api/account', {
        method: 'PUT',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          profile: {
            name: user.name,
            phone: user.phone || '',
            country: user.country || '',
            city: user.city || '',
            preferredContact: user.preferredContact || '',
            preferredLanguage: user.preferredLanguage || '',
            preferredCurrency: user.preferredCurrency || currency,
          },
          cart,
          rentalCart,
          saved,
        }),
      }).catch(() => undefined);
    }, 350);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [authenticated, accountReady, user, cart, rentalCart, saved, currency]);
  const syncLatestAdminState = useCallback(async () => {
    if (adminSyncConflictRef.current) {
      setAdminSyncStatus('error');
      return;
    }
    if (adminSyncInFlightRef.current) {
      adminSyncQueuedRef.current = true;
      return;
    }
    adminSyncInFlightRef.current = true;
    setAdminSyncStatus('saving');
    try {
      do {
        adminSyncQueuedRef.current = false;
        const response = await fetch('/api/marketplace', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            action: 'admin-sync',
            baseRevision: marketplaceRevisionRef.current,
            inventory: inventoryRef.current,
            storefrontContent: storefrontContentRef.current,
          }),
        });
        if (!response.ok) {
          if (response.status === 409) {
            const result = (await response.json().catch(() => null)) as {
              currentRevision?: number;
            } | null;
            if (Number.isInteger(result?.currentRevision)) {
              marketplaceRevisionRef.current = Number(result?.currentRevision);
              setMarketplaceRevision(Number(result?.currentRevision));
            }
            adminSyncConflictRef.current = true;
            setAdminSyncConflict(true);
          }
          setAdminSyncError(true);
          setAdminSyncStatus('error');
          adminSyncQueuedRef.current = false;
          break;
        }
        const result = (await response.json()) as { revision?: number };
        if (Number.isInteger(result.revision)) {
          marketplaceRevisionRef.current = Number(result.revision);
          setMarketplaceRevision(Number(result.revision));
        }
        adminSyncConflictRef.current = false;
        setAdminSyncConflict(false);
        setAdminSyncError(false);
        setAdminSyncStatus('saved');
      } while (adminSyncQueuedRef.current);
    } catch {
      setAdminSyncError(true);
      setAdminSyncStatus('error');
      adminSyncQueuedRef.current = false;
    } finally {
      adminSyncInFlightRef.current = false;
    }
  }, []);
  useEffect(() => {
    if (!isAdmin || !remoteReady || adminRevision === 0) return;
    const timeout = window.setTimeout(() => {
      void syncLatestAdminState();
    }, 750);
    return () => window.clearTimeout(timeout);
  }, [adminRevision, isAdmin, remoteReady, syncLatestAdminState]);
  const filtered = useMemo(() => {
    let r = modeInventory.filter(
      (c) =>
        !c.hidden &&
        isSellerListingVisible(c) &&
        (brand === 'All' ||
          c.make.toLowerCase().includes(brand.toLowerCase())) &&
        (model === 'All' || c.model === model) &&
        (body === 'Any' || c.body === body) &&
        (fuel === 'Any' || c.fuel === fuel) &&
        (minPrice === 'Any' ||
          (mode === 'rent' ? rentalRate(c) : c.price) >= Number(minPrice)) &&
        (maxPrice === 'Any' ||
          (mode === 'rent' ? rentalRate(c) : c.price) <= Number(maxPrice)) &&
        (minYear === 'Any' || c.year >= Number(minYear)) &&
        (origin === 'Any' || (c.origin || 'local') === origin) &&
        (country === 'Any' || c.country === country) &&
        (importRegion === 'Any' || c.importRegion === importRegion) &&
        (location === 'Any' || (c.city || c.location) === location) &&
        (engineMax === 'Any' ||
          Number(c.engineLitres || 0) <= Number(engineMax)) &&
        (sellerType === 'Any' || c.sellerType === sellerType) &&
        (!verifiedOnly || c.verified === true) &&
        (!availableOnly || (c.available !== false && !c.listingReservedAt)) &&
        (!latestOnly || Number(c.listedDaysAgo ?? 999) <= 7) &&
        (color === 'Any' || c.color === color) &&
        (transmission === 'Any' || c.transmission === transmission) &&
        (drivetrain === 'Any' || c.drivetrain === drivetrain) &&
        (maxKm === 'Any' || c.km <= Number(maxKm)) &&
        (doors === 'Any' || c.doors === Number(doors)) &&
        (seats === 'Any' || c.seats === Number(seats)) &&
        vehicleMatchesQuery(c, query, dictionary.vocabulary, m),
    );
    const priceForMode = (car: Car) =>
      mode === 'rent' ? rentalRate(car) : car.price;
    if (sort === 'price-low')
      r = [...r].sort((a, b) => priceForMode(a) - priceForMode(b));
    if (sort === 'price-high')
      r = [...r].sort((a, b) => priceForMode(b) - priceForMode(a));
    if (sort === 'newest') r = [...r].sort((a, b) => b.year - a.year);
    if (sort === 'oldest') r = [...r].sort((a, b) => a.year - b.year);
    if (sort === 'mileage') r = [...r].sort((a, b) => a.km - b.km);
    if (sort === 'engine')
      r = [...r].sort(
        (a, b) => Number(a.engineLitres || 0) - Number(b.engineLitres || 0),
      );
    return r;
  }, [
    modeInventory,
    mode,
    m,
    dictionary.vocabulary,
    brand,
    model,
    body,
    fuel,
    minPrice,
    maxPrice,
    minYear,
    location,
    origin,
    country,
    importRegion,
    engineMax,
    sellerType,
    verifiedOnly,
    availableOnly,
    latestOnly,
    color,
    transmission,
    drivetrain,
    maxKm,
    doors,
    seats,
    query,
    sort,
  ]);
  const updateFacet = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };
  const chooseBrand = (name: string) => {
    setBrand(name);
    setModel('All');
    setPage(1);
  };
  const selectMode = (next: 'buy' | 'rent' | 'parts') => {
    setGalleryFocus(false);
    if (next !== mode) {
      setMinPrice('Any');
      setMaxPrice('Any');
      setSort('recommended');
      setCompare([]);
      setCompareOpen(false);
    }
    if (mode === 'rent' && next !== 'rent') {
      setOrigin('Any');
      setCountry('Any');
      setLocation('Any');
      setImportRegion('Any');
    }
    setMode(next);
    setPage(1);
    if (next === 'rent') {
      const rentableInventory = inventory.filter(
        (car) =>
          !car.hidden &&
          (car.origin || 'local') === 'local' &&
          car.rentable === true &&
          car.available !== false &&
          rentalRate(car) > 0,
      );
      const brandStillAvailable =
        brand === 'All' ||
        rentableInventory.some((car) =>
          car.make.toLowerCase().includes(brand.toLowerCase()),
        );
      const modelStillAvailable =
        model === 'All' ||
        rentableInventory.some(
          (car) =>
            car.model === model &&
            (brand === 'All' ||
              car.make.toLowerCase().includes(brand.toLowerCase())),
        );
      if (!brandStillAvailable) setBrand('All');
      if (!brandStillAvailable || !modelStillAvailable) setModel('All');
      setOrigin('local');
      setImportRegion('Any');
    }
  };
  const scrollToInventory = () => {
    setHeroVisible(false);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const target = document.getElementById('inventory');
        if (!target) return;
        const header = document.querySelector<HTMLElement>('.topbar');
        const top =
          window.scrollY +
          target.getBoundingClientRect().top -
          (header?.offsetHeight || 0) -
          14;
        window.scrollTo({
          top: Math.max(0, top),
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'auto'
            : 'smooth',
        });
      }),
    );
  };
  const pushNavigationState = (update: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search);
    update(params);
    const search = params.toString();
    const next = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) window.history.pushState(null, '', next);
  };
  const headerNavigate = (next: 'buy' | 'rent' | 'parts') => {
    pushNavigationState((params) => {
      params.delete('view');
      params.delete('car');
      if (next === 'buy') params.delete('mode');
      else params.set('mode', next);
      if (next === 'rent') params.set('source', 'local');
      else if (mode === 'rent') {
        params.delete('source');
        params.delete('country');
        params.delete('city');
        params.delete('region');
      }
    });
    setSitePage('market');
    selectMode(next);
    scrollToInventory();
  };
  const galleryNavigate = () => {
    pushNavigationState((params) => {
      params.set('view', 'gallery');
      params.delete('car');
    });
    setSitePage('gallery');
    setGalleryFocus(true);
    setHeroVisible(true);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };
  const informationNavigate = (page: 'about' | 'contact' | 'ebuy') => {
    pushNavigationState((params) => {
      params.set('view', page);
      params.delete('car');
    });
    setSitePage(page);
    setGalleryFocus(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openVehicle = (car: Car) => {
    const params = new URLSearchParams(window.location.search);
    params.set('car', String(car.id));
    const search = params.toString();
    const next = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    if (window.history.state?.jfcarsOverlay === 'vehicle') {
      window.history.replaceState(window.history.state, '', next);
    } else {
      window.history.pushState({ jfcarsOverlay: 'vehicle' }, '', next);
    }
    setSelectedCar(car);
  };
  const closeVehicle = () => {
    if (window.history.state?.jfcarsOverlay === 'vehicle') {
      // popstate owns the dialog state during traversal; clearing first lets
      // the URL-sync effect corrupt the forward-history overlay entry.
      window.history.back();
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.delete('car');
    const search = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`,
    );
    setSelectedCar(null);
  };
  const reset = () => {
    setPage(1);
    setQuery('');
    setBrand('All');
    setModel('All');
    setBody('Any');
    setFuel('Any');
    setMinPrice('Any');
    setMaxPrice('Any');
    setMinYear('Any');
    setLocation('Any');
    setOrigin('Any');
    setCountry('Any');
    setImportRegion('Any');
    setEngineMax('Any');
    setSellerType('Any');
    setVerifiedOnly(false);
    setAvailableOnly(false);
    setLatestOnly(false);
    setColor('Any');
    setTransmission('Any');
    setDrivetrain('Any');
    setMaxKm('Any');
    setDoors('Any');
    setSeats('Any');
  };
  const activeFilters = [
    query && [`“${query}”`, () => updateFacet(setQuery, '')],
    brand !== 'All' && [brand, () => chooseBrand('All')],
    model !== 'All' && [model, () => updateFacet(setModel, 'All')],
    body !== 'Any' && [
      localize(body, dictionary.vocabulary),
      () => updateFacet(setBody, 'Any'),
    ],
    fuel !== 'Any' && [
      localize(fuel, dictionary.vocabulary),
      () => updateFacet(setFuel, 'Any'),
    ],
    minPrice !== 'Any' && [
      `≥ ${money(Number(minPrice), lang, currency, exchangeRates)}${mode === 'rent' ? `/${f.day}` : ''}`,
      () => updateFacet(setMinPrice, 'Any'),
    ],
    maxPrice !== 'Any' && [
      `${m.under} ${money(Number(maxPrice), lang, currency, exchangeRates)}${mode === 'rent' ? `/${f.day}` : ''}`,
      () => updateFacet(setMaxPrice, 'Any'),
    ],
    minYear !== 'Any' && [`${minYear}+`, () => updateFacet(setMinYear, 'Any')],
    location !== 'Any' && [location, () => updateFacet(setLocation, 'Any')],
    origin !== 'Any' &&
      mode !== 'rent' && [
        origin === 'local' ? m.local : m.abroad,
        () => updateFacet(setOrigin, 'Any'),
      ],
    country !== 'Any' && [
      localize(country, dictionary.vocabulary),
      () => updateFacet(setCountry, 'Any'),
    ],
    importRegion !== 'Any' && [
      localize(importRegion, dictionary.vocabulary),
      () => updateFacet(setImportRegion, 'Any'),
    ],
    engineMax !== 'Any' && [
      `≤ ${engineMax} L`,
      () => updateFacet(setEngineMax, 'Any'),
    ],
    sellerType !== 'Any' && [
      localize(sellerType, dictionary.vocabulary),
      () => updateFacet(setSellerType, 'Any'),
    ],
    verifiedOnly && [
      m.verifiedOnly,
      () => {
        setVerifiedOnly(false);
        setPage(1);
      },
    ],
    availableOnly && [
      m.availableOnly,
      () => {
        setAvailableOnly(false);
        setPage(1);
      },
    ],
    latestOnly && [
      m.latestOnly,
      () => {
        setLatestOnly(false);
        setPage(1);
      },
    ],
    color !== 'Any' && [
      localize(color, dictionary.vocabulary),
      () => updateFacet(setColor, 'Any'),
    ],
    transmission !== 'Any' && [
      localize(transmission, dictionary.vocabulary),
      () => updateFacet(setTransmission, 'Any'),
    ],
    drivetrain !== 'Any' && [
      drivetrain,
      () => updateFacet(setDrivetrain, 'Any'),
    ],
    maxKm !== 'Any' && [
      `≤ ${Number(maxKm) / 1000}k km`,
      () => updateFacet(setMaxKm, 'Any'),
    ],
    doors !== 'Any' && [
      `${doors} ${m.doorCount}`,
      () => updateFacet(setDoors, 'Any'),
    ],
    seats !== 'Any' && [
      `${seats} ${m.seatCount}`,
      () => updateFacet(setSeats, 'Any'),
    ],
  ].filter(Boolean) as [string, () => void][];

  const storefrontTheme = {
    ...defaultStorefrontTheme,
    ...storefrontContent.theme,
  };
  const storefrontStyle = {
    '--navy': storefrontTheme.primaryColor,
    '--ink': storefrontTheme.textColor,
    '--coral': storefrontTheme.accentColor,
    '--forest': storefrontTheme.buttonColor,
    '--header-background': storefrontTheme.headerBackground,
    '--hero-background': storefrontTheme.heroBackground,
    '--brand-search-background': storefrontTheme.brandSearchBackground,
  } as CSSProperties;
  const whatsappMessage = {
    en: 'Hello JFcars, I would like more information.',
    fr: 'Bonjour JFcars, je souhaite obtenir plus d’informations.',
    es: 'Hola JFcars, me gustaría recibir más información.',
    pt: 'Olá JFcars, gostaria de obter mais informações.',
  }[lang];
  const whatsappLink = whatsappHref(
    storefrontContent.whatsappNumber || '',
    whatsappMessage,
  );
  const storefront = (
    <main style={storefrontStyle}>
      <StorefrontHeader
        lang={lang}
        currency={currency}
        exchangeRateSnapshot={exchangeRateSnapshot}
        mode={mode}
        sitePage={sitePage}
        origin={origin}
        cartCount={cart.length + rentalCart.length}
        user={user}
        isAdmin={isAdmin}
        changeLanguage={changeLanguage}
        changeCurrency={changeCurrency}
        goHome={() => {
          pushNavigationState((params) => {
            params.delete('view');
            params.delete('car');
          });
          setSitePage('market');
          setSelectedCar(null);
          setHeroVisible(true);
          setGalleryFocus(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        headerNavigate={headerNavigate}
        galleryNavigate={galleryNavigate}
        informationNavigate={informationNavigate}
        setPanel={setPanel}
        setInfoTopic={setInfoTopic}
        openAdmin={() => {
          setHeroVisible(false);
          setGalleryFocus(false);
          setPanel('admin');
        }}
        openSell={() => setSellOpen(true)}
        resetOrigin={() => setOrigin('Any')}
      />
      {sitePage === 'market' && (
        <>
          <StorefrontHero
            heroVisible={heroVisible}
            storefrontContent={storefrontContent}
            query={query}
            lang={lang}
            currency={currency}
            exchangeRates={exchangeRates}
            onQueryChange={(value) => updateFacet(setQuery, value)}
            onQuickFilter={(index) => {
              if (index === 0) updateFacet(setFuel, 'Electric');
              else if (index === 1) updateFacet(setBody, 'SUV');
              else updateFacet(setMaxPrice, '20000000');
            }}
          />
          <section
            className={`brand-search ${mode === 'parts' ? 'parts-mode' : ''}`}
            id="inventory"
          >
            <div className="mode-tabs">
              <button
                className={mode === 'buy' ? 'active' : ''}
                onClick={() => selectMode('buy')}
              >
                <CarFront />
                {u.buy}
              </button>
              <button
                className={mode === 'rent' ? 'active' : ''}
                onClick={() => selectMode('rent')}
              >
                <KeyRound />
                {u.rent}
              </button>
              <button
                className={mode === 'parts' ? 'active' : ''}
                onClick={() => selectMode('parts')}
              >
                <Cog />
                {u.partsDemand}
              </button>
            </div>
            {!heroVisible && mode !== 'parts' && (
              <form
                className="catalog-search"
                action="/"
                method="get"
                onSubmit={(event) => {
                  event.preventDefault();
                  document
                    .getElementById('inventory')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {lang !== 'en' && (
                  <input type="hidden" name="lang" value={lang} />
                )}
                {mode === 'rent' && (
                  <input type="hidden" name="mode" value={mode} />
                )}
                <Search />
                <input
                  name="q"
                  value={query}
                  onChange={(event) =>
                    updateFacet(setQuery, event.target.value)
                  }
                  placeholder={t.search}
                  aria-label={t.search}
                />
                <button>
                  {t.go} <ArrowRight />
                </button>
              </form>
            )}
            <div className="brand-strip">
              <button
                className={brand === 'All' ? 'active' : ''}
                onClick={() => chooseBrand('All')}
              >
                <span className="all-brand">ALL</span>
                <b>{u.allMakes}</b>
              </button>
              {(mode === 'rent'
                ? brands.filter((brandOption) =>
                    directoryBrands.some(
                      (availableBrand) =>
                        availableBrand.name === brandOption.name,
                    ),
                  )
                : brands.slice(0, 7)
              ).map((b) => (
                <button
                  key={b.name}
                  className={brand == b.name ? 'active' : ''}
                  aria-label={b.name}
                  aria-pressed={brand === b.name}
                  onClick={() => {
                    chooseBrand(b.name);
                  }}
                >
                  <BrandLogo name={b.name} slug={b.slug} />
                  <b>{b.name}</b>
                </button>
              ))}
            </div>
            {brand !== 'All' && (
              <div className="model-row">
                <span>{u.models}</span>
                <button
                  type="button"
                  className={model === 'All' ? 'active' : ''}
                  onClick={() => updateFacet(setModel, 'All')}
                >
                  {u.allModels.replace('{brand}', brand)}
                </button>
                {Array.from(
                  new Set(
                    modeInventory
                      .filter((car) =>
                        car.make.toLowerCase().includes(brand.toLowerCase()),
                      )
                      .map((car) => car.model),
                  ),
                ).map((availableModel) => (
                  <button
                    type="button"
                    key={availableModel}
                    className={model === availableModel ? 'active' : ''}
                    onClick={() => updateFacet(setModel, availableModel)}
                  >
                    {availableModel}
                  </button>
                ))}
              </div>
            )}
            <div className="quick-filters">
              <span>{u.refine}</span>
              <button
                type="button"
                onClick={() =>
                  updateFacet(
                    setMaxPrice,
                    mode === 'rent' ? '60000' : '20000000',
                  )
                }
              >
                {m.under}{' '}
                {compactMoney(
                  mode === 'rent' ? 60000 : 20000000,
                  lang,
                  currency,
                  exchangeRates,
                )}
                {mode === 'rent' ? `/${f.day}` : ''}
              </button>
              <button type="button" onClick={() => updateFacet(setBody, 'SUV')}>
                SUV
              </button>
              <button
                type="button"
                onClick={() => updateFacet(setFuel, 'Electric')}
              >
                {f.quick[0]}
              </button>
              <button type="button" onClick={reset}>
                {u.clear}
              </button>
            </div>
            {currency !== 'XAF' && (
              <p className="currency-disclosure" role="note">
                {currencyDisclosure}
              </p>
            )}
            {activeFilters.length > 0 && (
              <div className="selected-filters">
                <b>{u.selected}</b>
                {activeFilters.map(([label, clear]) => (
                  <button type="button" key={label} onClick={clear}>
                    {label}
                    <X />
                  </button>
                ))}
                <button type="button" className="clear-filters" onClick={reset}>
                  {u.clear}
                </button>
              </div>
            )}
          </section>
          {mode === 'parts' ? (
            <Suspense fallback={<LayerLoading label={loadingLabel} />}>
              <LazyPartsPanel
                lang={lang}
                user={user}
                onRequest={async (request) => {
                  try {
                    const response = await fetch('/api/marketplace', {
                      method: 'POST',
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({
                        action: 'part-request',
                        payload: request,
                      }),
                    });
                    if (!response.ok) return null;
                    const data = (await response.json()) as {
                      item: PartRequest;
                    };
                    setPartRequests((items) => [data.item, ...items]);
                    if (authenticated)
                      setAccountPartRequestCount((count) => count + 1);
                    return data.item;
                  } catch {
                    return null;
                  }
                }}
              />
            </Suspense>
          ) : (
            <section className="market">
              <StorefrontFilters
                lang={lang}
                currency={currency}
                currencyCode={currencyCode}
                exchangeRates={exchangeRates}
                mode={mode}
                mobileFilters={mobileFilters}
                onClose={() => setMobileFilters(false)}
                reset={reset}
                filterPanelRef={filterPanelRef}
                filterCloseRef={filterCloseRef}
                brand={brand}
                chooseBrand={chooseBrand}
                modeInventory={modeInventory}
                directoryBrands={directoryBrands}
                resultCount={filtered.length}
                filters={{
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
                }}
                onFilterChange={(changes) => {
                  if (changes.origin !== undefined) setOrigin(changes.origin);
                  if (changes.country !== undefined)
                    setCountry(changes.country);
                  if (changes.importRegion !== undefined)
                    setImportRegion(changes.importRegion);
                  if (changes.location !== undefined)
                    setLocation(changes.location);
                  if (changes.minPrice !== undefined)
                    setMinPrice(changes.minPrice);
                  if (changes.maxPrice !== undefined)
                    setMaxPrice(changes.maxPrice);
                  if (changes.minYear !== undefined)
                    setMinYear(changes.minYear);
                  if (changes.body !== undefined) setBody(changes.body);
                  if (changes.fuel !== undefined) setFuel(changes.fuel);
                  if (changes.engineMax !== undefined)
                    setEngineMax(changes.engineMax);
                  if (changes.sellerType !== undefined)
                    setSellerType(changes.sellerType);
                  if (changes.maxKm !== undefined) setMaxKm(changes.maxKm);
                  if (changes.transmission !== undefined)
                    setTransmission(changes.transmission);
                  if (changes.drivetrain !== undefined)
                    setDrivetrain(changes.drivetrain);
                  if (changes.color !== undefined) setColor(changes.color);
                  if (changes.doors !== undefined) setDoors(changes.doors);
                  if (changes.seats !== undefined) setSeats(changes.seats);
                  setPage(1);
                }}
              />
              <StorefrontResults
                mode={mode}
                lang={lang}
                currency={currency}
                exchangeRates={exchangeRates}
                filtered={filtered}
                activeFilterCount={activeFilters.length}
                page={page}
                setPage={setPage}
                sort={sort}
                onSortChange={(value) => updateFacet(setSort, value)}
                filterButtonRef={filterButtonRef}
                mobileFilters={mobileFilters}
                onOpenFilters={() => setMobileFilters(true)}
                verifiedOnly={verifiedOnly}
                availableOnly={availableOnly}
                latestOnly={latestOnly}
                sellerType={sellerType}
                onToggleVerified={() => {
                  setVerifiedOnly((value) => !value);
                  setPage(1);
                }}
                onToggleAvailable={() => {
                  setAvailableOnly((value) => !value);
                  setPage(1);
                }}
                onToggleLatest={() => {
                  setLatestOnly((value) => !value);
                  setPage(1);
                }}
                onTogglePrivate={() => {
                  setSellerType((value) =>
                    value === 'Private' ? 'Any' : 'Private',
                  );
                  setPage(1);
                }}
                visibleCart={mode === 'rent' ? rentalCart : cart}
                compare={compare}
                saved={saved}
                openVehicle={openVehicle}
                onSave={(id) =>
                  setSaved((ids) =>
                    ids.includes(id)
                      ? ids.filter((item) => item !== id)
                      : [...ids, id],
                  )
                }
                onCompare={(id) =>
                  setCompare((ids) =>
                    ids.includes(id)
                      ? ids.filter((item) => item !== id)
                      : ids.length < 3
                        ? [...ids, id]
                        : ids,
                  )
                }
                onAddToCart={(id) => {
                  const updateCart = mode === 'rent' ? setRentalCart : setCart;
                  updateCart((ids) => (ids.includes(id) ? ids : [...ids, id]));
                }}
                reset={reset}
              />
            </section>
          )}
        </>
      )}
      {sitePage === 'ebuy' && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyEBuyPanel
            key={user?.email ?? 'guest'}
            lang={lang}
            signedIn={!!user}
            signIn={() => setPanel('auth')}
          />
        </Suspense>
      )}
      {sitePage === 'gallery' && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyMainGallery
            lang={lang}
            items={storefrontContent.gallery}
            title={
              storefrontContent[lang]?.galleryTitle ||
              dictionary.galleryCopy.title
            }
            description={
              storefrontContent[lang]?.galleryDescription ||
              dictionary.galleryCopy.description
            }
          />
        </Suspense>
      )}
      {(sitePage === 'about' || sitePage === 'contact') && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyInformationPage
            lang={lang}
            page={sitePage}
            whatsappNumber={storefrontContent.whatsappNumber}
          />
        </Suspense>
      )}
      {VEHICLE_SELLING_ENABLED && (
        <section className="sell-band">
          <div>
            <p>{f.sellEyebrow}</p>
            <h2>{t.sellCta}</h2>
            <span>{sellerListingCopy[lang].launch}</span>
          </div>
          <button onClick={() => (user ? setSellOpen(true) : setPanel('auth'))}>
            {t.start}
            <ArrowRight />
          </button>
        </section>
      )}
      {compare.length > 0 && (
        <div className="compare-bar">
          <div>
            <GitCompareArrows />
            <span>
              <b>{compare.length}</b> {m.cars} {m.selected}
            </span>
          </div>
          <div>
            <button onClick={() => setCompare([])}>{u.clear}</button>
            <button
              disabled={compare.length < 2}
              onClick={() => setCompareOpen(true)}
            >
              {m.compareNow} <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {compareOpen && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyComparePanel
            cars={modeInventory.filter((c) => compare.includes(c.id))}
            close={() => setCompareOpen(false)}
            remove={(id) => {
              const next = compare.filter((x) => x !== id);
              setCompare(next);
              if (next.length < 2) setCompareOpen(false);
            }}
            add={(id) =>
              mode === 'rent'
                ? setRentalCart((items) =>
                    items.includes(id) ? items : [...items, id],
                  )
                : setCart((items) =>
                    items.includes(id) ? items : [...items, id],
                  )
            }
            lang={lang}
            currency={currency}
            currencyRates={exchangeRates}
            mode={mode}
          />
        </Suspense>
      )}
      {selectedCar && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyVehicleDetails
            key={`${mode}-${selectedCar.id}`}
            car={selectedCar}
            inventory={modeInventory.filter(
              (candidate) =>
                !candidate.hidden &&
                candidate.available !== false &&
                !candidate.listingReservedAt,
            )}
            user={user}
            lang={lang}
            currency={currency}
            currencyRates={exchangeRates}
            mode={mode}
            whatsappNumber={storefrontContent.whatsappNumber}
            inCart={(mode === 'rent' ? rentalCart : cart).includes(
              selectedCar.id,
            )}
            close={closeVehicle}
            selectVehicle={openVehicle}
            add={() =>
              mode === 'rent'
                ? setRentalCart((s) =>
                    s.includes(selectedCar.id) ? s : [...s, selectedCar.id],
                  )
                : setCart((s) =>
                    s.includes(selectedCar.id) ? s : [...s, selectedCar.id],
                  )
            }
            onInquiry={async (inquiry) => {
              try {
                const response = await fetch('/api/marketplace', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    action: 'seller-inquiry',
                    payload: inquiry,
                  }),
                });
                if (!response.ok) return false;
                const data = (await response.json()) as {
                  item: SellerInquiry;
                };
                setSellerInquiries((items) => [data.item, ...items]);
                return true;
              } catch {
                return false;
              }
            }}
          />
        </Suspense>
      )}
      {panel && panel !== 'admin' && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyAccountLayer
            panel={panel}
            close={() => {
              setOpenSellerListings(false);
              setPanel(null);
            }}
            goAuth={() => setPanel('auth')}
            user={user}
            setUser={setUser}
            authMode={authMode}
            setAuthMode={setAuthMode}
            cart={cart}
            setCart={setCart}
            rentalCart={rentalCart}
            setRentalCart={setRentalCart}
            inventory={inventory}
            saved={saved}
            partRequestCount={
              authenticated ? accountPartRequestCount : partRequests.length
            }
            orders={userOrders}
            setOrders={setUserOrders}
            lang={lang}
            currency={currency}
            currencyRates={exchangeRates}
            onCurrencyChange={changeCurrency}
            onLanguageChange={changeLanguage}
            verificationStatus={verificationStatus}
            customerListings={openSellerListings}
            onListingChange={() => {
              void fetch('/api/marketplace', { cache: 'no-store' })
                .then((response) =>
                  response.ok
                    ? (response.json() as Promise<{ inventory?: Car[] }>)
                    : null,
                )
                .then((data) => {
                  if (Array.isArray(data?.inventory))
                    setInventory(data.inventory);
                })
                .catch(() => undefined);
            }}
          />
        </Suspense>
      )}{' '}
      {panel === 'admin' && isAdmin && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyAdminPanel
            inventory={inventory}
            setInventory={(items) => {
              setInventory(items);
              setAdminSyncStatus('saving');
              setAdminRevision((revision) => revision + 1);
            }}
            partRequests={partRequests}
            setPartRequests={setPartRequests}
            sellerInquiries={sellerInquiries}
            setSellerInquiries={setSellerInquiries}
            storefrontContent={storefrontContent}
            setStorefrontContent={(content) => {
              setStorefrontContent(content);
              setAdminSyncStatus('saving');
              setAdminRevision((revision) => revision + 1);
            }}
            orders={orders}
            setOrders={setOrders}
            sellRequests={sellRequests}
            setSellRequests={setSellRequests}
            onListingInventoryChanged={setInventory}
            onMarketplaceRevision={(revision) => {
              marketplaceRevisionRef.current = revision;
              setMarketplaceRevision(revision);
              setAdminSyncStatus('saved');
            }}
            persistenceStatus={adminSyncStatus}
            persistenceError={adminSyncError}
            persistenceConflict={adminSyncConflict}
            reloadMarketplace={() => window.location.reload()}
            close={() => setPanel(null)}
          />
        </Suspense>
      )}
      {VEHICLE_SELLING_ENABLED && sellOpen && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazySellCarPanel
            lang={lang}
            close={() => setSellOpen(false)}
            onManage={() => {
              setSellOpen(false);
              setOpenSellerListings(true);
              setPanel('profile');
            }}
          />
        </Suspense>
      )}
      {infoTopic && (
        <Suspense fallback={<LayerLoading label={loadingLabel} />}>
          <LazyInfoPanel close={() => setInfoTopic(null)} />
        </Suspense>
      )}
      {whatsappLink && (
        <a
          className="whatsapp-float"
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp"
        >
          <MessageCircle />
          <span>WhatsApp</span>
        </a>
      )}
      <StorefrontFooter
        lang={lang}
        signedIn={!!user}
        onTop={() => {
          setGalleryFocus(false);
          setHeroVisible(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        headerNavigate={headerNavigate}
        galleryNavigate={galleryNavigate}
        informationNavigate={informationNavigate}
        setPanel={setPanel}
        setInfoTopic={setInfoTopic}
      />
    </main>
  );
  return <StorefrontLocale value={dictionary}>{storefront}</StorefrontLocale>;
}

import { BrandLogo } from './storefront/filter-controls';

const loadMarketplacePanels = () => import('./marketplace-panels');
const LazyPartsPanel = lazy(() =>
  loadMarketplacePanels().then(({ PartsPanel }) => ({ default: PartsPanel })),
);
const LazySellCarPanel = lazy(() =>
  loadMarketplacePanels().then(({ SellCarPanel }) => ({
    default: SellCarPanel,
  })),
);
const LazyInfoPanel = lazy(() =>
  loadMarketplacePanels().then(({ InfoPanel }) => ({ default: InfoPanel })),
);

const LazyEBuyPanel = lazy(() =>
  import('@/components/jfcars/ebuy/EBuyPanel').then(({ EBuyPanel }) => ({
    default: EBuyPanel,
  })),
);
const loadMediaPages = () => import('@/components/jfcars/media');
const LazyMainGallery = lazy(() =>
  loadMediaPages().then(({ MainGallery }) => ({ default: MainGallery })),
);
const LazyInformationPage = lazy(() =>
  loadMediaPages().then(({ InformationPage }) => ({
    default: InformationPage,
  })),
);
const LazyAccountLayer = lazy(() =>
  import('@/components/jfcars/account').then(({ AccountLayer }) => ({
    default: AccountLayer,
  })),
);

const LazyAdminPanel = lazy(() =>
  import('@/components/jfcars/admin').then(({ AdminPanel }) => ({
    default: AdminPanel,
  })),
);

const loadVehicleInterfaces = () => import('@/components/jfcars/vehicle');

const LazyComparePanel = lazy(() =>
  loadVehicleInterfaces().then(({ ComparePanel }) => ({
    default: ComparePanel,
  })),
);

const LazyVehicleDetails = lazy(() =>
  loadVehicleInterfaces().then(({ VehicleDetails }) => ({
    default: VehicleDetails,
  })),
);
