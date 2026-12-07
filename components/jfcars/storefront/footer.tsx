import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';
import { MapPin } from 'lucide-react';
import type { Lang } from '@/lib/marketplace/types';
import { JFCARS_EMAILS } from '@/lib/brand';
import { mailtoHref } from '@/lib/contact';
import type { MarketplaceMode, StorefrontPanel } from './header';

export function StorefrontFooter({
  lang,
  signedIn,
  onTop,
  headerNavigate,
  galleryNavigate,
  informationNavigate,
  setPanel,
  setInfoTopic,
}: {
  lang: Lang;
  signedIn: boolean;
  onTop: () => void;
  headerNavigate: (mode: MarketplaceMode) => void;
  galleryNavigate: () => void;
  informationNavigate: (page: 'about' | 'contact' | 'ebuy') => void;
  setPanel: (panel: StorefrontPanel) => void;
  setInfoTopic: (topic: 'help') => void;
}) {
  const dictionary = useStorefrontDictionary();
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <section className="footer-brand">
          <button className="logo" onClick={onTop} aria-label="JFcars">
            <span>JF</span>cars<i>.</i>
          </button>
          <span className="footer-parent">
            {dictionary.footerCopy.parentBrand}
          </span>
          <p>{dictionary.footerCopy.summary}</p>
          <a
            className="footer-email"
            href={mailtoHref(JFCARS_EMAILS.primary)}
            aria-label={`${dictionary.footerCopy.email}: ${JFCARS_EMAILS.primary}`}
          >
            {JFCARS_EMAILS.primary}
          </a>
          <div className="footer-markets">
            <MapPin />
            <span>{dictionary.footerCopy.markets}</span>
          </div>
        </section>
        <nav aria-label={dictionary.footerCopy.explore}>
          <h2>{dictionary.footerCopy.explore}</h2>
          <button onClick={() => headerNavigate('buy')}>
            {dictionary.footerCopy.buy}
          </button>
          <button onClick={() => headerNavigate('rent')}>
            {dictionary.footerCopy.rent}
          </button>
          <button onClick={() => headerNavigate('parts')}>
            {dictionary.footerCopy.parts}
          </button>
          <button onClick={() => informationNavigate('ebuy')}>eBuy</button>
          <button onClick={galleryNavigate}>
            {dictionary.footerCopy.gallery}
          </button>
          <button onClick={() => informationNavigate('about')}>
            {dictionary.footerCopy.about}
          </button>
          <button onClick={() => informationNavigate('contact')}>
            {dictionary.footerCopy.contact}
          </button>
        </nav>
        <nav aria-label={dictionary.footerCopy.accountHelp}>
          <h2>{dictionary.footerCopy.accountHelp}</h2>
          <button onClick={() => setPanel(signedIn ? 'profile' : 'auth')}>
            {dictionary.footerCopy.account}
          </button>
          <button onClick={() => setPanel('cart')}>
            {dictionary.footerCopy.cartRequests}
          </button>
          <button onClick={() => setInfoTopic('help')}>
            {dictionary.footerCopy.help}
          </button>
        </nav>
        <nav aria-label={dictionary.footerCopy.legal}>
          <h2>{dictionary.footerCopy.legal}</h2>
          <a href={`/policies/privacy?lang=${lang}`}>
            {dictionary.footerCopy.privacy}
          </a>
          <a href={`/policies/terms?lang=${lang}`}>
            {dictionary.footerCopy.terms}
          </a>
        </nav>
      </div>
      <div className="footer-bottom">
        <div>
          <p>{dictionary.footerCopy.notice}</p>
          <p className="map-attribution">
            Central Africa map:{' '}
            <a
              href="https://commons.wikimedia.org/wiki/File:Africa-countries-central.svg"
              target="_blank"
              rel="noreferrer"
            >
              ReneeWrites / Wikimedia Commons
            </a>{' '}
            ·{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
          </p>
        </div>
        <span>© 2026 JFcars. {dictionary.footerCopy.copyright}</span>
      </div>
    </footer>
  );
}
