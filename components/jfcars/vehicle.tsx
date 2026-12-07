'use client';

import { useStorefrontDictionary } from '@/components/jfcars/storefront-locale';

import Image from 'next/image';
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  MapPin,
  MessageCircle,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  type Lang,
  type Currency,
  type Car,
  type UserAccount,
  type SellerInquiry,
  canonicalBrandName,
  money,
  rentalRate,
  localize,
  numberFor,
  carPlace,
  formValue,
} from '@/components/jfcars/config';
import { useDialog } from '@/components/jfcars/useDialog';
import { whatsappHref } from '@/lib/contact';
import type { CurrencyRates } from '@/lib/exchange-rates';
import { listingStatusCopy, sellerListingCopy } from './seller-listing-copy';
import { trackListingEvent } from './listing-events';
import { carPagePath } from '@/lib/car-links';
import { shareCar } from './car-page-actions';
export function VehicleDetails({
  car,
  inventory,
  user,
  lang,
  currency,
  currencyRates,
  mode,
  close,
  selectVehicle,
  add,
  inCart,
  onInquiry,
  whatsappNumber,
}: {
  car: Car;
  inventory: Car[];
  user: UserAccount | null;
  lang: Lang;
  currency: Currency;
  currencyRates: CurrencyRates;
  mode: 'buy' | 'rent' | 'parts';
  close: () => void;
  selectVehicle: (car: Car) => void;
  add: () => void;
  inCart: boolean;
  onInquiry: (inquiry: SellerInquiry) => Promise<boolean>;
  whatsappNumber?: string;
}) {
  const dictionary = useStorefrontDictionary();
  const u = dictionary.ui;
  const m = dictionary.marketCopy;
  const images = Array.from(
    new Set([car.image, ...(car.images || [])].filter(Boolean)),
  );
  const [photoView, setPhotoView] = useState(0);
  const [added, setAdded] = useState(inCart);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const listingLabels = sellerListingCopy[lang];
  const lifecycle = listingStatusCopy[lang];
  useEffect(() => {
    if (mode === 'buy' && !car.sample) trackListingEvent(car.id, 'view');
  }, [car.id, car.sample, mode]);

  async function shareListing() {
    try {
      if (
        (await shareCar(
          carPagePath(car.id, lang),
          `${car.make} ${car.model}`,
        )) === 'copied'
      ) {
        setShareStatus(listingLabels.copied);
      }
    } catch {
      setShareStatus(listingLabels.copyError);
    }
  }
  const detailThumbnailStart = Math.min(
    Math.max(photoView - 3, 0),
    Math.max(images.length - 8, 0),
  );
  const detailThumbnails = images
    .slice(detailThumbnailStart, detailThumbnailStart + 8)
    .map((image, offset) => ({
      image,
      index: detailThumbnailStart + offset,
    }));
  const closeVehicleLayer = () => {
    if (viewerOpen) setViewerOpen(false);
    else close();
  };
  useDialog(closeVehicleLayer);
  const labels = {
    en: {
      year: 'Year',
      mileage: 'Mileage',
      fuel: 'Fuel',
      body: 'Body',
      gearbox: 'Transmission',
      drive: 'Drivetrain',
      color: 'Color',
      seats: 'Seats',
      location: 'Location',
      source: 'Stock source',
      engine: 'Engine',
      sellerType: 'Seller',
      price: 'Price',
      desc: 'A vehicle listing with clear seller-provided details and support from our regional team.',
      vehiclePhotos: 'Vehicle photos',
      similar: 'Similar vehicles in the store',
      similarText: 'More available vehicles that closely match this listing.',
      mightLike: 'You might like',
      mightLikeText:
        'Other available vehicles selected by body, fuel and price.',
      viewVehicle: 'View vehicle',
      gallery: ['Exterior', 'Cabin', 'Detail'],
      viewAll: 'View all photos',
      photos: 'photos',
      contactTitle: 'Contact this seller',
      contactName: 'Your name',
      contactPhone: 'Phone or WhatsApp',
      contactMessage: 'Message',
      send: 'Send request',
      sent: 'Request sent. The seller will contact you shortly.',
      added: 'Added to cart',
      whatsapp: 'Chat on WhatsApp',
      whatsappMessage: `Hello JFcars, I am interested in the ${car.year} ${car.make} ${car.model}.`,
      abs: 'ABS braking system',
      airConditioning: 'Air conditioning',
      bluetooth: 'Bluetooth',
      parkingCamera: 'Parking camera',
      sections: [
        'Photos',
        'Overview',
        'Equipment',
        'Seller',
        'Similar',
        'For you',
      ],
    },
    fr: {
      year: 'Année',
      mileage: 'Kilométrage',
      fuel: 'Énergie',
      body: 'Carrosserie',
      gearbox: 'Transmission',
      drive: 'Motricité',
      color: 'Couleur',
      seats: 'Places',
      location: 'Localisation',
      source: 'Origine du stock',
      engine: 'Cylindrée',
      sellerType: 'Vendeur',
      price: 'Prix',
      desc: 'Une annonce automobile avec des informations claires fournies par le vendeur et l’accompagnement de notre équipe régionale.',
      vehiclePhotos: 'Photos du véhicule',
      similar: 'Véhicules similaires en stock',
      similarText: 'D’autres véhicules disponibles proches de cette annonce.',
      mightLike: 'Vous pourriez aimer',
      mightLikeText:
        'D’autres véhicules disponibles selon la carrosserie, l’énergie et le prix.',
      viewVehicle: 'Voir le véhicule',
      gallery: ['Extérieur', 'Habitacle', 'Détail'],
      viewAll: 'Voir toutes les photos',
      photos: 'photos',
      contactTitle: 'Contacter ce vendeur',
      contactName: 'Votre nom',
      contactPhone: 'Téléphone ou WhatsApp',
      contactMessage: 'Message',
      send: 'Envoyer la demande',
      sent: 'Demande envoyée. Le vendeur vous contactera rapidement.',
      added: 'Ajouté au panier',
      whatsapp: 'Discuter sur WhatsApp',
      whatsappMessage: `Bonjour JFcars, je suis intéressé(e) par le véhicule ${car.year} ${car.make} ${car.model}.`,
      abs: 'Système de freinage ABS',
      airConditioning: 'Climatisation',
      bluetooth: 'Bluetooth',
      parkingCamera: 'Caméra de recul',
      sections: [
        'Photos',
        'Aperçu',
        'Équipements',
        'Vendeur',
        'Similaires',
        'Pour vous',
      ],
    },
    es: {
      year: 'Año',
      mileage: 'Kilometraje',
      fuel: 'Combustible',
      body: 'Carrocería',
      gearbox: 'Transmisión',
      drive: 'Tracción',
      color: 'Color',
      seats: 'Plazas',
      location: 'Ubicación',
      source: 'Origen del stock',
      engine: 'Cilindrada',
      sellerType: 'Vendedor',
      price: 'Precio',
      desc: 'Un anuncio de vehículo con información clara del vendedor y asistencia de nuestro equipo regional.',
      vehiclePhotos: 'Fotos del vehículo',
      similar: 'Vehículos similares en la tienda',
      similarText: 'Más vehículos disponibles similares a este anuncio.',
      mightLike: 'También te puede gustar',
      mightLikeText:
        'Otros vehículos disponibles según carrocería, combustible y precio.',
      viewVehicle: 'Ver vehículo',
      gallery: ['Exterior', 'Habitáculo', 'Detalle'],
      viewAll: 'Ver todas las fotos',
      photos: 'fotos',
      contactTitle: 'Contactar con este vendedor',
      contactName: 'Tu nombre',
      contactPhone: 'Teléfono o WhatsApp',
      contactMessage: 'Mensaje',
      send: 'Enviar solicitud',
      sent: 'Solicitud enviada. El vendedor se pondrá en contacto pronto.',
      added: 'Añadido al carrito',
      whatsapp: 'Hablar por WhatsApp',
      whatsappMessage: `Hola JFcars, me interesa el vehículo ${car.year} ${car.make} ${car.model}.`,
      abs: 'Sistema de frenado ABS',
      airConditioning: 'Aire acondicionado',
      bluetooth: 'Bluetooth',
      parkingCamera: 'Cámara de aparcamiento',
      sections: [
        'Fotos',
        'Resumen',
        'Equipamiento',
        'Vendedor',
        'Similares',
        'Para ti',
      ],
    },
    pt: {
      year: 'Ano',
      mileage: 'Quilometragem',
      fuel: 'Combustível',
      body: 'Carroçaria',
      gearbox: 'Transmissão',
      drive: 'Tracção',
      color: 'Cor',
      seats: 'Lugares',
      location: 'Localização',
      source: 'Origem do stock',
      engine: 'Cilindrada',
      sellerType: 'Vendedor',
      price: 'Preço',
      desc: 'Um anúncio de veículo com informações claras fornecidas pelo vendedor e o apoio da nossa equipa regional.',
      vehiclePhotos: 'Fotografias do veículo',
      similar: 'Veículos semelhantes em stock',
      similarText: 'Mais veículos disponíveis semelhantes a este anúncio.',
      mightLike: 'Também poderá gostar',
      mightLikeText:
        'Outros veículos disponíveis seleccionados por carroçaria, combustível e preço.',
      viewVehicle: 'Ver veículo',
      gallery: ['Exterior', 'Interior', 'Detalhe'],
      viewAll: 'Ver todas as fotografias',
      photos: 'fotografias',
      contactTitle: 'Contactar este vendedor',
      contactName: 'O seu nome',
      contactPhone: 'Telefone ou WhatsApp',
      contactMessage: 'Mensagem',
      send: 'Enviar pedido',
      sent: 'Pedido enviado. O vendedor entrará em contacto brevemente.',
      added: 'Adicionado ao carrinho',
      whatsapp: 'Falar pelo WhatsApp',
      whatsappMessage: `Olá JFcars, tenho interesse no veículo ${car.year} ${car.make} ${car.model}.`,
      abs: 'Sistema de travagem ABS',
      airConditioning: 'Ar condicionado',
      bluetooth: 'Bluetooth',
      parkingCamera: 'Câmara de estacionamento',
      sections: [
        'Fotografias',
        'Resumo',
        'Equipamento',
        'Vendedor',
        'Semelhantes',
        'Para si',
      ],
    },
  }[lang];
  const listingUrl = new URL(
    carPagePath(car.id, lang),
    typeof window === 'undefined'
      ? 'https://jfcars.4rbl.com'
      : window.location.origin,
  ).href;
  const whatsappLink = whatsappHref(
    whatsappNumber || '',
    `${labels.whatsappMessage}\n${listingUrl}`,
  );
  const recommendations = useMemo(() => {
    const unique = new Map<number, Car>();
    inventory.forEach((candidate) => {
      if (
        candidate.id !== car.id &&
        !candidate.hidden &&
        candidate.available !== false
      )
        unique.set(candidate.id, candidate);
    });
    const pool = Array.from(unique.values());
    const priceOf = (candidate: Car) =>
      mode === 'rent' ? rentalRate(candidate) : candidate.price;
    const currentPrice = Math.max(priceOf(car), 1);
    const priceDistance = (candidate: Car) =>
      Math.abs(priceOf(candidate) - currentPrice) / currentPrice;
    const similarScore = (candidate: Car) =>
      (canonicalBrandName(candidate.make) === canonicalBrandName(car.make)
        ? 8
        : 0) +
      (candidate.body === car.body ? 4 : 0) +
      (candidate.fuel === car.fuel ? 2 : 0) +
      ((candidate.origin || 'local') === (car.origin || 'local') ? 1 : 0) +
      Math.max(0, 2 - priceDistance(candidate) * 4);
    const ranked = [...pool].sort(
      (a, b) =>
        similarScore(b) - similarScore(a) ||
        priceDistance(a) - priceDistance(b),
    );
    const similarCount = Math.min(3, Math.max(1, Math.ceil(pool.length / 2)));
    const similar = ranked.slice(0, similarCount);
    const used = new Set(similar.map((candidate) => candidate.id));
    const mightLikeScore = (candidate: Car) =>
      (candidate.body === car.body ? 4 : 0) +
      (candidate.fuel === car.fuel ? 3 : 0) +
      ((candidate.origin || 'local') === (car.origin || 'local') ? 2 : 0) +
      (candidate.verified ? 1 : 0) +
      Math.max(0, 2 - priceDistance(candidate) * 3);
    const mightLike = ranked
      .filter((candidate) => !used.has(candidate.id))
      .sort(
        (a, b) =>
          mightLikeScore(b) - mightLikeScore(a) ||
          priceDistance(a) - priceDistance(b),
      )
      .slice(0, 3);
    return { similar, mightLike };
  }, [car, inventory, mode]);
  const specs = [
    [labels.year, car.year],
    [labels.mileage, `${numberFor(car.km, lang)} km`],
    [labels.fuel, localize(car.fuel, dictionary.vocabulary)],
    [labels.body, localize(car.body, dictionary.vocabulary)],
    [
      labels.gearbox,
      localize(car.transmission || 'Automatic', dictionary.vocabulary),
    ],
    [labels.drive, car.drivetrain || 'FWD'],
    [labels.color, localize(car.color, dictionary.vocabulary)],
    [labels.seats, car.seats || 5],
    [
      labels.source,
      car.origin === 'abroad'
        ? localize('Abroad', dictionary.vocabulary)
        : localize('Local', dictionary.vocabulary),
    ],
    [
      labels.engine,
      Number(car.engineLitres || 0) === 0
        ? localize('Electric', dictionary.vocabulary)
        : `${car.engineLitres} L`,
    ],
    [
      labels.sellerType,
      localize(car.sellerType || 'Dealer', dictionary.vocabulary),
    ],
  ];
  const detailSections = [
    [labels.sections[0], 'detail-photos'],
    [labels.sections[1], 'detail-overview'],
    [labels.sections[2], 'detail-equipment'],
    [labels.sections[3], 'detail-seller'],
    ...(recommendations.similar.length
      ? [[labels.sections[4], 'detail-similar']]
      : []),
    ...(recommendations.mightLike.length
      ? [[labels.sections[5], 'detail-for-you']]
      : []),
  ];
  return (
    <div
      className="layer vehicle-layer"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="presentation"
    >
      <dialog
        open
        className="vehicle-detail"
        aria-label={`${car.make} ${car.model}`}
      >
        <button className="detail-close" onClick={close} aria-label={u.close}>
          <X />
        </button>
        <div className="detail-gallery" id="detail-photos">
          <div className="detail-gallery-heading">
            <h3>
              <Images />
              {labels.vehiclePhotos}
            </h3>
            <span>
              {images.length} {labels.photos}
            </span>
          </div>
          <div className="detail-gallery-stage">
            <Image
              src={images[photoView]}
              alt={`${car.make} ${car.model} — ${labels.gallery[photoView] || labels.photos}`}
              width={1400}
              height={900}
              unoptimized
              loading="eager"
              decoding="async"
              sizes="(max-width: 760px) 100vw, 62vw"
            />
            <button
              className="view-all-photos"
              onClick={() => setViewerOpen(true)}
            >
              {labels.viewAll} · {images.length} {labels.photos}
            </button>
          </div>
          <div className="detail-thumbnails">
            {detailThumbnails.map(({ image, index }) => (
              <button
                key={`${image}-${index}`}
                className={photoView === index ? 'active' : ''}
                onClick={() => setPhotoView(index)}
              >
                <Image
                  src={image}
                  alt=""
                  width={260}
                  height={170}
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  sizes="130px"
                />
                <span>
                  {labels.gallery[index] || `${labels.photos} ${index + 1}`}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="detail-summary">
          <p className="auth-kicker">
            {car.verified && !car.sample ? (
              <strong
                className="listing-verified-badge"
                title={lifecycle.reviewed}
              >
                <Check />
                {lifecycle.verified}
              </strong>
            ) : (
              localize(car.sellerType || 'Dealer', dictionary.vocabulary)
            )}
          </p>
          <h2>
            {car.make} {car.model}
          </h2>
          {car.listingReservedAt && <p>{lifecycle.reserved}</p>}
          {car.sample && (
            <p className="sample-detail-note">
              {lang === 'fr'
                ? 'Annonce et photos de démonstration — remplacez-les dans Admin avant toute transaction.'
                : lang === 'es'
                  ? 'Anuncio y fotos de demostración; sustitúyelos en Admin antes de cualquier operación.'
                  : lang === 'pt'
                    ? 'Anúncio e fotografias de demonstração — substitua-os no Admin antes de qualquer transacção.'
                    : 'Demonstration listing and reference photos—replace them in Admin before any transaction.'}
            </p>
          )}
          <p>{labels.desc}</p>
          <strong>
            {mode === 'rent'
              ? `${money(rentalRate(car), lang, currency, currencyRates)}/${dictionary.flowCopy.day}`
              : money(car.price, lang, currency, currencyRates)}
          </strong>
          <div className="detail-location">
            <MapPin />
            {carPlace(car, dictionary.vocabulary)}
          </div>
          {car.origin === 'abroad' && (
            <p className="detail-import-note">
              <strong>{m.abroadAvailability}</strong>
              {m.importNote}
            </p>
          )}
          <button
            className={added ? 'detail-added' : ''}
            disabled={Boolean(car.listingReservedAt)}
            onClick={() => {
              add();
              setAdded(true);
            }}
          >
            {added ? labels.added : mode === 'rent' ? u.book : u.addCart}
            {added ? <Check /> : <ShoppingCart />}
          </button>
          {whatsappLink && !car.listingReservedAt && (
            <a
              className="detail-whatsapp"
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (mode === 'buy' && !car.sample)
                  trackListingEvent(car.id, 'whatsapp');
              }}
            >
              <MessageCircle />
              {labels.whatsapp}
            </a>
          )}
          {mode === 'buy' && (
            <>
              <button
                type="button"
                className="contact-seller"
                onClick={() => void shareListing()}
              >
                {listingLabels.share}
              </button>
              {shareStatus && <output>{shareStatus}</output>}
            </>
          )}
          {!car.listingReservedAt && (
            <button
              className="contact-seller"
              onClick={() => setContactOpen((v) => !v)}
              aria-expanded={contactOpen}
            >
              {u.contact}
              {contactOpen ? <X /> : <ArrowRight />}
            </button>
          )}
          {contactOpen && !car.listingReservedAt && (
            <form
              className="seller-contact"
              onSubmit={async (e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                setContactBusy(true);
                setContactError(false);
                const saved = await onInquiry({
                  id: crypto.randomUUID(),
                  carId: car.id,
                  customer: formValue(data, 'customer'),
                  phone: formValue(data, 'phone'),
                  message: formValue(data, 'message'),
                });
                setContactBusy(false);
                if (saved) setContactSent(true);
                else setContactError(true);
              }}
            >
              {contactSent ? (
                <p>
                  <Check />
                  {labels.sent}
                </p>
              ) : (
                <>
                  <h3>{labels.contactTitle}</h3>
                  <label>
                    {labels.contactName}
                    <input
                      name="customer"
                      defaultValue={user?.name || ''}
                      autoComplete="name"
                      required
                    />
                  </label>
                  <label>
                    {labels.contactPhone}
                    <input
                      name="phone"
                      defaultValue={user?.phone || ''}
                      autoComplete="tel"
                      required
                      type="tel"
                    />
                  </label>
                  <label>
                    {labels.contactMessage}
                    <textarea
                      name="message"
                      defaultValue={`${car.make} ${car.model}`}
                    />
                  </label>
                  <button disabled={contactBusy}>
                    {contactBusy
                      ? lang === 'fr'
                        ? 'Envoi…'
                        : lang === 'es'
                          ? 'Enviando…'
                          : lang === 'pt'
                            ? 'A enviar…'
                            : 'Sending…'
                      : labels.send}
                    <ArrowRight />
                  </button>
                  {contactError && (
                    <p className="form-notice" role="alert">
                      {lang === 'fr'
                        ? 'Impossible d’envoyer la demande. Réessayez.'
                        : lang === 'es'
                          ? 'No se pudo enviar la solicitud. Inténtalo de nuevo.'
                          : lang === 'pt'
                            ? 'Não foi possível enviar o pedido. Tente novamente.'
                            : 'We could not send your request. Please try again.'}
                    </p>
                  )}
                </>
              )}
            </form>
          )}
        </div>
        <nav className="detail-nav">
          {detailSections.map(([label, sectionId]) => (
            <button
              key={sectionId}
              onClick={() =>
                document
                  .getElementById(sectionId)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="detail-specs" id="detail-overview">
          <h3>{u.overview}</h3>
          <div>
            {specs.map(([k, v]) => (
              <span key={String(k)}>
                <small>{k}</small>
                <b>{v}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="detail-equipment" id="detail-equipment">
          <h3>{u.equipment}</h3>
          <div>
            {[
              u.inspected,
              u.noAccident,
              u.original,
              u.service,
              labels.abs,
              labels.airConditioning,
              labels.bluetooth,
              labels.parkingCamera,
            ].map((x) => (
              <span key={x}>
                <Check />
                {x}
              </span>
            ))}
          </div>
        </div>
        <div className="detail-seller" id="detail-seller">
          <div>
            <span>JF</span>
            <div>
              <h3>{u.seller}</h3>
              <p>
                JFcars Marketplace ·{' '}
                {localize(car.sellerType || 'Dealer', dictionary.vocabulary)}
              </p>
            </div>
          </div>
          <b>{carPlace(car, dictionary.vocabulary)}</b>
        </div>
        {recommendations.similar.length > 0 && (
          <section className="detail-recommendations" id="detail-similar">
            <header>
              <h3>{labels.similar}</h3>
              <span>{labels.similarText}</span>
            </header>
            <div className="detail-recommendation-grid">
              {recommendations.similar.map((candidate) => (
                <VehicleRecommendationCard
                  key={candidate.id}
                  car={candidate}
                  lang={lang}
                  currency={currency}
                  currencyRates={currencyRates}
                  mode={mode}
                  action={labels.viewVehicle}
                  onSelect={() => selectVehicle(candidate)}
                />
              ))}
            </div>
          </section>
        )}
        {recommendations.mightLike.length > 0 && (
          <section
            className="detail-recommendations alternate"
            id="detail-for-you"
          >
            <header>
              <h3>{labels.mightLike}</h3>
              <span>{labels.mightLikeText}</span>
            </header>
            <div className="detail-recommendation-grid">
              {recommendations.mightLike.map((candidate) => (
                <VehicleRecommendationCard
                  key={candidate.id}
                  car={candidate}
                  lang={lang}
                  currency={currency}
                  currencyRates={currencyRates}
                  mode={mode}
                  action={labels.viewVehicle}
                  onSelect={() => selectVehicle(candidate)}
                />
              ))}
            </div>
          </section>
        )}
      </dialog>
      {viewerOpen && (
        <PhotoViewer
          images={images}
          photoView={photoView}
          setPhotoView={setPhotoView}
          makeModel={`${car.make} ${car.model}`}
          galleryLabels={labels.gallery}
          photosLabel={labels.photos}
          viewAllLabel={labels.viewAll}
          closeLabel={u.close}
          previousLabel={dictionary.accessibilityCopy.previousPhoto}
          nextLabel={dictionary.accessibilityCopy.nextPhoto}
          close={() => setViewerOpen(false)}
        />
      )}
    </div>
  );
}

function PhotoViewer({
  images,
  photoView,
  setPhotoView,
  makeModel,
  galleryLabels,
  photosLabel,
  viewAllLabel,
  closeLabel,
  previousLabel,
  nextLabel,
  close,
}: {
  images: string[];
  photoView: number;
  setPhotoView: Dispatch<SetStateAction<number>>;
  makeModel: string;
  galleryLabels: readonly string[];
  photosLabel: string;
  viewAllLabel: string;
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
  close: () => void;
}) {
  useDialog(close);
  const thumbnailStart = Math.min(
    Math.max(photoView - 3, 0),
    Math.max(images.length - 7, 0),
  );
  const thumbnails = images
    .slice(thumbnailStart, thumbnailStart + 7)
    .map((image, offset) => ({ image, index: thumbnailStart + offset }));
  return (
    <dialog open className="photo-viewer" aria-label={viewAllLabel}>
      <button className="viewer-close" onClick={close} aria-label={closeLabel}>
        <X />
      </button>
      {images.length > 1 ? (
        <button
          className="viewer-arrow prev"
          onClick={() =>
            setPhotoView(
              (current) => (current + images.length - 1) % images.length,
            )
          }
          aria-label={previousLabel}
        >
          <ChevronLeft />
        </button>
      ) : (
        <span />
      )}
      <figure>
        <Image
          src={images[photoView]}
          alt={`${makeModel} — ${galleryLabels[photoView] || photosLabel}`}
          width={1600}
          height={1000}
          unoptimized
          loading="eager"
          decoding="async"
          sizes="(max-width: 760px) 100vw, 86vw"
        />
        <figcaption>
          <span>
            {galleryLabels[photoView] || `${photosLabel} ${photoView + 1}`}
          </span>
          <b>
            {photoView + 1} / {images.length}
          </b>
        </figcaption>
      </figure>
      {images.length > 1 ? (
        <button
          className="viewer-arrow next"
          onClick={() =>
            setPhotoView((current) => (current + 1) % images.length)
          }
          aria-label={nextLabel}
        >
          <ChevronRight />
        </button>
      ) : (
        <span />
      )}
      <div>
        {thumbnails.map(({ image, index }) => (
          <button
            key={`${image}-${index}`}
            className={photoView === index ? 'active' : ''}
            onClick={() => setPhotoView(index)}
          >
            <Image
              src={image}
              alt={galleryLabels[index] || `${photosLabel} ${index + 1}`}
              width={240}
              height={150}
              unoptimized
              loading="lazy"
              decoding="async"
              sizes="120px"
            />
          </button>
        ))}
      </div>
    </dialog>
  );
}

export function VehicleRecommendationCard({
  car,
  lang,
  currency,
  currencyRates,
  mode,
  action,
  onSelect,
}: {
  car: Car;
  lang: Lang;
  currency: Currency;
  currencyRates: CurrencyRates;
  mode: 'buy' | 'rent' | 'parts';
  action: string;
  onSelect: () => void;
}) {
  const dictionary = useStorefrontDictionary();
  return (
    <article className="detail-recommendation-card">
      <button className="recommendation-photo" onClick={onSelect}>
        <Image
          src={car.image}
          alt={`${car.make} ${car.model}`}
          width={720}
          height={460}
          unoptimized
          loading="lazy"
          decoding="async"
          sizes="(max-width: 760px) 82vw, 28vw"
        />
      </button>
      <div>
        <p>
          {car.year} · {localize(car.fuel, dictionary.vocabulary)}
        </p>
        <h4>
          {car.make} {car.model}
        </h4>
        <span>
          <MapPin />
          {carPlace(car, dictionary.vocabulary)}
        </span>
        <strong>
          {mode === 'rent'
            ? `${money(rentalRate(car), lang, currency, currencyRates)}/${dictionary.flowCopy.day}`
            : money(car.price, lang, currency, currencyRates)}
        </strong>
        <button className="recommendation-action" onClick={onSelect}>
          {action}
          <ArrowRight />
        </button>
      </div>
    </article>
  );
}
export function ComparePanel({
  cars,
  close,
  remove,
  add,
  lang,
  currency,
  currencyRates,
  mode,
}: {
  cars: Car[];
  close: () => void;
  remove: (id: number) => void;
  add: (id: number) => void;
  lang: Lang;
  currency: Currency;
  currencyRates: CurrencyRates;
  mode: 'buy' | 'rent' | 'parts';
}) {
  const dictionary = useStorefrontDictionary();
  useDialog(close);
  const c = dictionary.compareCopy;
  const u = dictionary.ui;
  const f = dictionary.flowCopy;
  return (
    <div
      className="layer compare-layer"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="presentation"
    >
      <dialog open className="compare-panel" aria-label={c.title}>
        <header>
          <div>
            <p>{c.eyebrow}</p>
            <h2>{c.title}</h2>
          </div>
          <button onClick={close} aria-label={c.close}>
            <X />
          </button>
        </header>
        <div className="compare-columns">
          {cars.map((c) => (
            <article key={c.id}>
              <button
                onClick={() => remove(c.id)}
                aria-label={`${dictionary.compareCopy.remove} ${c.make} ${c.model}`}
              >
                <X />
              </button>
              <Image
                src={c.image}
                alt=""
                width={640}
                height={400}
                unoptimized
                loading="lazy"
                decoding="async"
                sizes="(max-width: 760px) 82vw, 32vw"
              />
              <p>
                {c.year} · {localize(c.fuel, dictionary.vocabulary)}
              </p>
              <h3>
                {c.make} {c.model}
              </h3>
              <strong>
                {mode === 'rent'
                  ? `${money(rentalRate(c), lang, currency, currencyRates)}/${f.day}`
                  : money(c.price, lang, currency, currencyRates)}
              </strong>
              <dl>
                <div>
                  <dt>{dictionary.compareCopy.mileage}</dt>
                  <dd>{numberFor(c.km, lang)} km</dd>
                </div>
                <div>
                  <dt>{dictionary.compareCopy.body}</dt>
                  <dd>{localize(c.body, dictionary.vocabulary)}</dd>
                </div>
                <div>
                  <dt>{dictionary.compareCopy.transmission}</dt>
                  <dd>{localize(c.transmission, dictionary.vocabulary)}</dd>
                </div>
                <div>
                  <dt>{dictionary.compareCopy.drivetrain}</dt>
                  <dd>{c.drivetrain}</dd>
                </div>
                <div>
                  <dt>{dictionary.compareCopy.seats}</dt>
                  <dd>{c.seats}</dd>
                </div>
                <div>
                  <dt>{dictionary.compareCopy.location}</dt>
                  <dd>{carPlace(c, dictionary.vocabulary)}</dd>
                </div>
              </dl>
              <button
                className="compare-cart"
                disabled={Boolean(c.listingReservedAt)}
                onClick={() => add(c.id)}
              >
                {mode === 'rent' ? u.book : dictionary.compareCopy.add}{' '}
                <ShoppingCart />
              </button>
            </article>
          ))}
        </div>
      </dialog>
    </div>
  );
}
