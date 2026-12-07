import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';
import { ArrowRight, Check, Search, Sparkles, X } from 'lucide-react';
import {
  type Lang,
  type Currency,
  type StorefrontContent,
  compactMoney,
  defaultHeroImage,
  defaultHeroVideo,
} from '@/components/jfcars/config';
import { isSafeMediaSource } from '@/lib/storefront-content';
import type { CurrencyRates } from '@/lib/exchange-rates';
import { HeroVideo } from './hero-video';

export function StorefrontHero({
  heroVisible,
  storefrontContent,
  query,
  lang,
  currency,
  exchangeRates,
  onQueryChange,
  onQuickFilter,
}: {
  heroVisible: boolean;
  storefrontContent: StorefrontContent;
  query: string;
  lang: Lang;
  currency: Currency;
  exchangeRates: CurrencyRates;
  onQueryChange: (value: string) => void;
  onQuickFilter: (index: number) => void;
}) {
  const dictionary = useStorefrontDictionary();
  const t = dictionary.copy,
    a = dictionary.accessibilityCopy,
    f = dictionary.flowCopy,
    m = dictionary.marketCopy;
  return (
    <>
      {heroVisible && (
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <Sparkles size={15} /> {f.eyebrow}
            </p>
            <h1>{storefrontContent[lang]?.headline || t.hero}</h1>
            <p>{storefrontContent[lang]?.description || t.sub}</p>
            <form
              className="searchbar"
              action="/"
              method="get"
              onSubmit={(event) => {
                event.preventDefault();
                document
                  .getElementById('inventory')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {lang !== 'en' && (
                <input type="hidden" name="lang" value={lang} />
              )}
              <Search />
              <input
                name="q"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t.search}
              />
              {query && (
                <button
                  type="button"
                  className="clear"
                  onClick={() => onQueryChange('')}
                  aria-label={a.clearSearch}
                >
                  <X />
                </button>
              )}
              <button className="searchbtn">
                {t.go}
                <ArrowRight />
              </button>
            </form>
            <div className="quick">
              <span>{t.quick}:</span>
              {f.quick.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onQuickFilter(index)}
                >
                  {index === 2
                    ? `${m.under} ${compactMoney(
                        20000000,
                        lang,
                        currency,
                        exchangeRates,
                      )}`
                    : label}
                </button>
              ))}
            </div>
          </div>
          <div className="hero-art">
            <HeroVideo
              src={
                isSafeMediaSource(storefrontContent.heroVideo)
                  ? storefrontContent.heroVideo
                  : defaultHeroVideo
              }
              poster={
                isSafeMediaSource(storefrontContent.heroImage)
                  ? storefrontContent.heroImage
                  : defaultHeroImage
              }
              playLabel={a.playHero}
              pauseLabel={a.pauseHero}
            />
            <div className="stat">
              <b>5</b>
              <span>{f.markets}</span>
            </div>
            <div className="shape shape-one" />
            <div className="shape shape-two" />
          </div>
        </section>
      )}
      <section className="trust">
        {m.trust.map((x) => (
          <span key={x}>
            <Check />
            {x}
          </span>
        ))}
      </section>
    </>
  );
}
