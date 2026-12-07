import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';
import {
  ArrowRight,
  CarFront,
  ChevronDown,
  Images,
  KeyRound,
  Languages,
  Menu,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import {
  type Lang,
  type Currency,
  type UserAccount,
  profileCompletion,
  currencyLabel,
  supportedCurrencies,
  VEHICLE_SELLING_ENABLED,
} from '@/components/jfcars/config';
import { useEffect, useRef, useState } from 'react';
import type { ExchangeRateSnapshot } from '@/lib/exchange-rates';

export type StorefrontPage =
  | 'market'
  | 'gallery'
  | 'about'
  | 'contact'
  | 'ebuy';
export type MarketplaceMode = 'buy' | 'rent' | 'parts';
export type StorefrontPanel = 'auth' | 'cart' | 'profile' | 'admin';

export function StorefrontHeader({
  lang,
  currency,
  exchangeRateSnapshot,
  mode,
  sitePage,
  origin,
  cartCount,
  user,
  isAdmin,
  changeLanguage,
  changeCurrency,
  goHome,
  headerNavigate,
  galleryNavigate,
  informationNavigate,
  setPanel,
  setInfoTopic,
  openAdmin,
  openSell,
  resetOrigin,
}: {
  lang: Lang;
  currency: Currency;
  exchangeRateSnapshot: ExchangeRateSnapshot;
  mode: MarketplaceMode;
  sitePage: StorefrontPage;
  origin: string;
  cartCount: number;
  user: UserAccount | null;
  isAdmin: boolean;
  changeLanguage: (value: Lang) => void;
  changeCurrency: (value: Currency) => void;
  goHome: () => void;
  headerNavigate: (mode: MarketplaceMode) => void;
  galleryNavigate: () => void;
  informationNavigate: (page: 'about' | 'contact' | 'ebuy') => void;
  setPanel: (panel: StorefrontPanel) => void;
  setInfoTopic: (topic: 'help') => void;
  openAdmin: () => void;
  openSell: () => void;
  resetOrigin: () => void;
}) {
  const dictionary = useStorefrontDictionary();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [marketMenuOpen, setMarketMenuOpen] = useState(false);
  const marketSelectorRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const u = dictionary.ui;
  const t = dictionary.copy;
  const a = dictionary.accessibilityCopy;
  const navigateInfo = (page: 'about' | 'contact' | 'ebuy') => {
    informationNavigate(page);
    setMobileMenu(false);
  };
  useEffect(() => {
    if (!marketMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        marketSelectorRef.current &&
        !marketSelectorRef.current.contains(event.target as Node)
      )
        setMarketMenuOpen(false);
    };
    const closeWithKeyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMarketMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('keydown', closeWithKeyboard);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('keydown', closeWithKeyboard);
    };
  }, [marketMenuOpen]);
  useEffect(() => {
    if (!mobileMenu) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !mobileMenuRef.current?.contains(target) &&
        !menuToggleRef.current?.contains(target)
      ) {
        setMobileMenu(false);
      }
    };
    const closeWithKeyboard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileMenu(false);
      menuToggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('keydown', closeWithKeyboard);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('keydown', closeWithKeyboard);
    };
  }, [mobileMenu]);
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
  const marketSelectorDone =
    lang === 'fr'
      ? 'Terminé'
      : lang === 'es'
        ? 'Listo'
        : lang === 'pt'
          ? 'Concluído'
          : 'Done';
  const marketRateStatus = exchangeRateSnapshot.live
    ? lang === 'fr'
      ? `Taux quotidiens actualisés · ${currencyRateLabel}`
      : lang === 'es'
        ? `Tipos diarios actualizados · ${currencyRateLabel}`
        : lang === 'pt'
          ? `Taxas diárias atualizadas · ${currencyRateLabel}`
          : `Daily rates updated · ${currencyRateLabel}`
    : lang === 'fr'
      ? `Taux de secours vérifiés · ${currencyRateLabel}`
      : lang === 'es'
        ? `Tipos de respaldo verificados · ${currencyRateLabel}`
        : lang === 'pt'
          ? `Taxas de reserva verificadas · ${currencyRateLabel}`
          : `Verified fallback rates · ${currencyRateLabel}`;
  return (
    <>
      <header className="topbar">
        <button className="logo" onClick={goHome}>
          <span>JF</span>cars<i>.</i>
        </button>
        <nav>
          <button
            className={mode === 'buy' && sitePage === 'market' ? 'active' : ''}
            onClick={() => headerNavigate('buy')}
          >
            {u.buyCar}
          </button>
          <button
            className={mode === 'rent' && sitePage === 'market' ? 'active' : ''}
            onClick={() => headerNavigate('rent')}
          >
            {u.rentCar}
          </button>
          <button
            className={
              mode === 'parts' && sitePage === 'market' ? 'active' : ''
            }
            onClick={() => headerNavigate('parts')}
          >
            {u.parts}
          </button>
          <button
            className={sitePage === 'ebuy' ? 'active' : ''}
            onClick={() => navigateInfo('ebuy')}
          >
            eBuy
          </button>
          <button
            className={sitePage === 'gallery' ? 'active' : ''}
            onClick={galleryNavigate}
          >
            {dictionary.galleryCopy.nav}
          </button>
          <button
            className={sitePage === 'about' ? 'active' : ''}
            onClick={() => navigateInfo('about')}
          >
            {dictionary.footerCopy.about}
          </button>
          <button
            className={sitePage === 'contact' ? 'active' : ''}
            onClick={() => navigateInfo('contact')}
          >
            {dictionary.footerCopy.contact}
          </button>
          {isAdmin && (
            <button
              onClick={() => {
                openAdmin();
              }}
            >
              Admin
            </button>
          )}
        </nav>
        <div className="actions">
          <div className="market-selector" ref={marketSelectorRef}>
            <button
              className="market-selector-trigger"
              type="button"
              aria-expanded={marketMenuOpen}
              aria-controls="market-preferences-menu"
              aria-label={`${a.language}: ${dictionary.languageLabels[lang]}. ${currencyLabel(currency)}`}
              onClick={() => setMarketMenuOpen((open) => !open)}
            >
              <span aria-hidden="true">
                {lang === 'fr'
                  ? '🇫🇷'
                  : lang === 'es'
                    ? '🇪🇸'
                    : lang === 'pt'
                      ? '🇦🇴'
                      : '🇬🇧'}
              </span>
              <b>{currencyCode}</b>
              <ChevronDown aria-hidden="true" />
            </button>
            {marketMenuOpen && (
              <div
                className="market-selector-menu"
                id="market-preferences-menu"
              >
                <section>
                  <p>
                    <Languages aria-hidden="true" />
                    {a.language}
                  </p>
                  <div className="market-language-options">
                    {(
                      [
                        ['en', '🇬🇧'],
                        ['fr', '🇫🇷'],
                        ['es', '🇪🇸'],
                        ['pt', '🇦🇴'],
                      ] as const
                    ).map(([code, flag]) => (
                      <button
                        key={code}
                        type="button"
                        className={lang === code ? 'active' : ''}
                        aria-pressed={lang === code}
                        onClick={() => changeLanguage(code)}
                      >
                        <span aria-hidden="true">{flag}</span>
                        {dictionary.languageLabels[code]}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <p>
                    {lang === 'fr'
                      ? 'Devise'
                      : lang === 'es'
                        ? 'Moneda'
                        : lang === 'pt'
                          ? 'Moeda'
                          : 'Currency'}
                  </p>
                  <div className="market-currency-options">
                    {supportedCurrencies.map((code) => (
                      <button
                        key={code}
                        type="button"
                        className={currency === code ? 'active' : ''}
                        aria-pressed={currency === code}
                        onClick={() => changeCurrency(code)}
                      >
                        {currencyLabel(code)}
                      </button>
                    ))}
                  </div>
                  <small className="market-rate-status" aria-live="polite">
                    {marketRateStatus}
                  </small>
                </section>
                <div className="market-selector-actions">
                  <button
                    type="button"
                    className="market-selector-done"
                    onClick={() => setMarketMenuOpen(false)}
                  >
                    {marketSelectorDone}
                  </button>
                </div>
              </div>
            )}
          </div>
          <button
            className="saved"
            aria-label={u.cart}
            onClick={() => setPanel('cart')}
          >
            <ShoppingCart size={18} />
            <span>{u.cart}</span>
            {cartCount > 0 && <b>{cartCount}</b>}
          </button>
          <button
            className={`account${user && profileCompletion(user) < 100 ? ' incomplete' : ''}`}
            aria-label={
              user
                ? `${user.name}${profileCompletion(user) < 100 ? ` · ${dictionary.profileCopy.completeAction}` : ''}`
                : u.signIn
            }
            onClick={() => setPanel(user ? 'profile' : 'auth')}
          >
            {user ? (
              <i className="account-avatar">{user.name.slice(0, 1)}</i>
            ) : (
              <User size={18} />
            )}
            <span>{user ? user.name.split(' ')[0] : u.signIn}</span>
          </button>
          {VEHICLE_SELLING_ENABLED && (
            <button
              className="sell"
              onClick={() => (user ? openSell() : setPanel('auth'))}
            >
              {t.sell}
              <ArrowRight size={17} />
            </button>
          )}
          <button
            ref={menuToggleRef}
            className="menu"
            type="button"
            aria-label={a.menu}
            aria-expanded={mobileMenu}
            aria-controls="jfcars-mobile-menu"
            onClick={() => setMobileMenu((v) => !v)}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {mobileMenu && (
        <nav className="mobile-nav" id="jfcars-mobile-menu" ref={mobileMenuRef}>
          <button
            onClick={() => {
              setPanel(user ? 'profile' : 'auth');
              setMobileMenu(false);
            }}
          >
            {user ? dictionary.footerCopy.account : u.signIn}
          </button>
          <button
            onClick={() => {
              headerNavigate('buy');
              setMobileMenu(false);
            }}
          >
            {u.buyCar}
          </button>
          <button
            onClick={() => {
              headerNavigate('rent');
              setMobileMenu(false);
            }}
          >
            {u.rentCar}
          </button>
          <button
            onClick={() => {
              headerNavigate('parts');
              setMobileMenu(false);
            }}
          >
            {u.parts}
          </button>
          <button onClick={() => navigateInfo('ebuy')}>eBuy</button>
          <button
            onClick={() => {
              setMobileMenu(false);
              galleryNavigate();
            }}
          >
            {dictionary.galleryCopy.nav}
          </button>
          <button
            onClick={() => {
              navigateInfo('about');
            }}
          >
            {dictionary.footerCopy.about}
          </button>
          <button
            onClick={() => {
              navigateInfo('contact');
            }}
          >
            {dictionary.footerCopy.contact}
          </button>
          <button
            onClick={() => {
              setInfoTopic('help');
              setMobileMenu(false);
            }}
          >
            {dictionary.footerCopy.help}
          </button>
          <a
            href={`/policies/privacy?lang=${lang}`}
            onClick={() => setMobileMenu(false)}
          >
            {dictionary.footerCopy.privacy}
          </a>
          <a
            href={`/policies/terms?lang=${lang}`}
            onClick={() => setMobileMenu(false)}
          >
            {dictionary.footerCopy.terms}
          </a>
          {isAdmin && (
            <button
              onClick={() => {
                openAdmin();
                setMobileMenu(false);
              }}
            >
              Admin console
            </button>
          )}
        </nav>
      )}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          className={
            sitePage === 'market' && mode === 'buy' && origin !== 'abroad'
              ? 'active'
              : ''
          }
          onClick={() => {
            resetOrigin();
            headerNavigate('buy');
          }}
        >
          <CarFront />
          <span>
            {lang === 'fr'
              ? 'Acheter'
              : lang === 'es'
                ? 'Comprar'
                : lang === 'pt'
                  ? 'Comprar'
                  : 'Buy'}
          </span>
        </button>
        <button
          className={sitePage === 'market' && mode === 'rent' ? 'active' : ''}
          onClick={() => headerNavigate('rent')}
        >
          <KeyRound />
          <span>
            {lang === 'fr'
              ? 'Louer'
              : lang === 'es'
                ? 'Alquilar'
                : lang === 'pt'
                  ? 'Alugar'
                  : 'Rent'}
          </span>
        </button>
        <button
          className={sitePage === 'gallery' ? 'active' : ''}
          onClick={galleryNavigate}
        >
          <Images />
          <span>{dictionary.galleryCopy.nav}</span>
        </button>
        <button
          className={sitePage === 'ebuy' ? 'active' : ''}
          onClick={() => navigateInfo('ebuy')}
        >
          <ShoppingBag />
          <span>eBuy</span>
        </button>
      </nav>
    </>
  );
}
