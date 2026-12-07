import { MapPin } from 'lucide-react';
import { type Lang, footerCopy } from '@/components/jfcars/config';
import { JFCARS_EMAILS } from '@/lib/brand';
import { mailtoHref } from '@/lib/contact';
import type { InfoTopic, MarketplaceMode, StorefrontPanel } from './header';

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
  setInfoTopic: (topic: InfoTopic) => void;
}) {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <section className="footer-brand">
          <button className="logo" onClick={onTop} aria-label="JFcars">
            <span>JF</span>cars<i>.</i>
          </button>
          <span className="footer-parent">{footerCopy[lang].parentBrand}</span>
          <p>{footerCopy[lang].summary}</p>
          <a
            className="footer-email"
            href={mailtoHref(JFCARS_EMAILS.primary)}
            aria-label={`${footerCopy[lang].email}: ${JFCARS_EMAILS.primary}`}
          >
            {JFCARS_EMAILS.primary}
          </a>
          <div className="footer-markets">
            <MapPin />
            <span>{footerCopy[lang].markets}</span>
          </div>
        </section>
        <nav aria-label={footerCopy[lang].explore}>
          <h2>{footerCopy[lang].explore}</h2>
          <button onClick={() => headerNavigate('buy')}>
            {footerCopy[lang].buy}
          </button>
          <button onClick={() => headerNavigate('rent')}>
            {footerCopy[lang].rent}
          </button>
          <button onClick={() => headerNavigate('parts')}>
            {footerCopy[lang].parts}
          </button>
          <button onClick={() => informationNavigate('ebuy')}>eBuy</button>
          <button onClick={galleryNavigate}>{footerCopy[lang].gallery}</button>
          <button onClick={() => informationNavigate('about')}>
            {footerCopy[lang].about}
          </button>
          <button onClick={() => informationNavigate('contact')}>
            {footerCopy[lang].contact}
          </button>
        </nav>
        <nav aria-label={footerCopy[lang].accountHelp}>
          <h2>{footerCopy[lang].accountHelp}</h2>
          <button onClick={() => setPanel(signedIn ? 'profile' : 'auth')}>
            {footerCopy[lang].account}
          </button>
          <button onClick={() => setPanel('cart')}>
            {footerCopy[lang].cartRequests}
          </button>
          <button onClick={() => setInfoTopic('help')}>
            {footerCopy[lang].help}
          </button>
        </nav>
        <nav aria-label={footerCopy[lang].legal}>
          <h2>{footerCopy[lang].legal}</h2>
          <button onClick={() => setInfoTopic('privacy')}>
            {footerCopy[lang].privacy}
          </button>
          <button onClick={() => setInfoTopic('terms')}>
            {footerCopy[lang].terms}
          </button>
        </nav>
      </div>
      <div className="footer-bottom">
        <div>
          <p>{footerCopy[lang].notice}</p>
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
        <span>© 2026 JFcars. {footerCopy[lang].copyright}</span>
      </div>
    </footer>
  );
}
