import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { env } from 'cloudflare:workers';
import { CarPageActions } from '@/components/jfcars/car-page-actions';
import { listingStatusCopy } from '@/components/jfcars/seller-listing-copy';
import {
  carPlace,
  localize,
  money,
  numberFor,
} from '@/components/jfcars/config';
import { loadDictionary } from '@/components/jfcars/locales';
import { carPagePath } from '@/lib/car-links';
import { showSampleListings } from '@/lib/catalog';
import { whatsappHref } from '@/lib/contact';
import { publicSiteUrl } from '@/lib/email';
import {
  ensureNormalizedData,
  readStorefrontPresentation,
  readVehicles,
} from '@/lib/marketplace-store';
import { pageLanguage } from '@/lib/page-language';
import { ensureDatabase } from '@/lib/site-db';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
};

const words = {
  en: {
    browse: 'Browse cars',
    details: 'View full listing and contact seller',
    mileage: 'km',
    example: 'Sample listing',
    enquire: 'Hello JFcars, I’m interested in this vehicle:',
  },
  fr: {
    browse: 'Voir les voitures',
    details: 'Voir l’annonce complète et contacter le vendeur',
    mileage: 'km',
    example: 'Annonce exemple',
    enquire: 'Bonjour JFcars, ce véhicule m’intéresse :',
  },
  es: {
    browse: 'Ver coches',
    details: 'Ver el anuncio completo y contactar al vendedor',
    mileage: 'km',
    example: 'Anuncio de ejemplo',
    enquire: 'Hola JFcars, me interesa este vehículo:',
  },
  pt: {
    browse: 'Ver automóveis',
    details: 'Ver o anúncio completo e contactar o vendedor',
    mileage: 'km',
    example: 'Anúncio de exemplo',
    enquire: 'Olá JFcars, tenho interesse neste veículo:',
  },
};

const getCar = cache(async (raw: string) => {
  const id = Number(raw);
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(id)) notFound();
  const db = await ensureDatabase();
  await ensureNormalizedData(db);
  const [car] = await readVehicles(db, false, id);
  if (!car || car.available === false || (car.sample && !showSampleListings()))
    notFound();
  return car;
});

async function carPageOrigin() {
  const requestHeaders = await headers();
  // Use the request origin for the Sites preview and local QA. The configured
  // public origin is authoritative on the self-hosted deployment.
  const host = requestHeaders.get('host') || '';
  const previewHost = 'jfcars.jhavik-kim.chatgpt.site';
  if (
    host === previewHost ||
    requestHeaders.get('x-forwarded-host') === previewHost
  )
    return `https://${previewHost}`;
  if (
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    requestHeaders.get('x-forwarded-host') === null
  )
    return `http://${host}`;
  return publicSiteUrl();
}

async function pageData({ params, searchParams }: PageProps) {
  const [{ id }, { lang }] = await Promise.all([params, searchParams]);
  const car = await getCar(id);
  const locale = pageLanguage(lang);
  const name = `${car.year} ${car.make} ${car.model}`;
  const { vocabulary } = await loadDictionary(locale);
  const price = money(car.price, locale, 'XAF');
  const location = carPlace(car, vocabulary);
  const title = `${name} · ${price}`;
  const summary = [
    price,
    location,
    `${numberFor(car.km, locale)} ${words[locale].mileage}`,
    localize(car.fuel, vocabulary),
  ].join(' · ');
  return { car, locale, name, title, price, location, summary, vocabulary };
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { car, locale, name, title, summary } = await pageData(props);
  const origin = await carPageOrigin();
  const canonical = new URL(carPagePath(car.id, locale), origin);
  const images = [{ url: new URL(car.image || '/og.jpg', origin), alt: name }];
  return {
    metadataBase: new URL(origin),
    title,
    description: summary,
    alternates: {
      canonical,
      languages: Object.fromEntries(
        Object.keys(words).map((lang) => [
          lang,
          new URL(carPagePath(car.id, pageLanguage(lang)), origin),
        ]),
      ),
    },
    openGraph: {
      type: 'website',
      siteName: 'JFcars',
      title,
      description: summary,
      url: canonical,
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: summary,
      images,
    },
    ...(car.sample ? { robots: { index: false } } : {}),
  };
}

export default async function CarPage(props: PageProps) {
  const { car, locale, name, title, price, location, vocabulary } =
    await pageData(props);
  const labels = words[locale];
  const lifecycle = listingStatusCopy[locale];
  const href = new URL(carPagePath(car.id, locale), await carPageOrigin()).href;
  const storefront = await readStorefrontPresentation(await ensureDatabase());
  const contact = (env as { JFCARS_WHATSAPP_NUMBER?: string })
    .JFCARS_WHATSAPP_NUMBER;
  const whatsapp = whatsappHref(
    storefront.whatsappNumber || contact || '',
    `${labels.enquire} ${name}\n${href}`,
  );
  return (
    <main className="car-page" lang={locale}>
      <a className="car-page-back" href={`/?lang=${locale}`}>
        {labels.browse}
      </a>
      <div className="car-page-layout">
        <Image
          className="car-page-photo"
          src={car.image}
          alt={name}
          width={1200}
          height={800}
          unoptimized
          loading="eager"
          fetchPriority="high"
          sizes="(max-width: 760px) 100vw, 55vw"
        />
        <section className="car-page-detail">
          {car.sample && <p>{labels.example}</p>}
          {car.verified && !car.sample && (
            <p>
              <strong
                className="listing-verified-badge"
                title={lifecycle.reviewed}
              >
                {lifecycle.verified}
              </strong>
            </p>
          )}
          <h1>{name}</h1>
          {car.listingReservedAt && <p>{lifecycle.reserved}</p>}
          <p className="car-page-price">{price}</p>
          <p>
            {location} · {numberFor(car.km, locale)} {labels.mileage} ·{' '}
            {localize(car.fuel, vocabulary)}
          </p>
          <CarPageActions
            id={car.id}
            lang={locale}
            href={href}
            title={title}
            whatsapp={car.listingReservedAt ? '' : whatsapp}
            sample={Boolean(car.sample)}
          />
          <a
            className="car-page-details-link"
            href={`/?lang=${locale}&car=${car.id}`}
          >
            {labels.details}
          </a>
        </section>
      </div>
    </main>
  );
}
