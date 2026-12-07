import { copy, galleryCopy } from '../translations';
import Image from 'next/image';
import { defaultGalleryItems, normalizeGallery } from '../gallery-content';
import { useState } from 'react';
import { Check, Upload } from 'lucide-react';
import {
  defaultStorefrontTheme,
  isSafeMediaSource,
} from '@/lib/storefront-content';
import {
  type Lang,
  type StorefrontContent,
  defaultHeroImage,
  defaultHeroVideo,
} from '@/components/jfcars/config';
import { normalizeWhatsAppNumber } from '@/lib/contact';
import { uploadMedia } from './upload-media';
import { AdminShipmentJournal } from './shipment-journal';
import type { AdminPersistenceStatus } from '../admin';

function ThemeColorControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="theme-color-control">
      <span>{label}</span>
      <span>
        <input
          type="color"
          value={value}
          aria-label={label}
          onChange={(event) => onChange(event.target.value)}
        />
        <code>{value.toUpperCase()}</code>
      </span>
    </label>
  );
}

export function AdminStorefrontContent({
  storefrontContent,
  setStorefrontContent,
  persistenceStatus,
  active,
}: {
  storefrontContent: StorefrontContent;
  setStorefrontContent: (content: StorefrontContent) => void;
  persistenceStatus: AdminPersistenceStatus;
  active: boolean;
}) {
  const [contentSaved, setContentSaved] = useState(false),
    [contentLocale, setContentLocale] = useState<Lang>('en'),
    [contentDraft, setContentDraft] = useState<StorefrontContent>({
      en: {
        headline: storefrontContent.en?.headline || copy.en.hero,
        description: storefrontContent.en?.description || copy.en.sub,
        galleryTitle:
          storefrontContent.en?.galleryTitle || galleryCopy.en.title,
        galleryDescription:
          storefrontContent.en?.galleryDescription ||
          galleryCopy.en.description,
      },
      fr: {
        headline: storefrontContent.fr?.headline || copy.fr.hero,
        description: storefrontContent.fr?.description || copy.fr.sub,
        galleryTitle:
          storefrontContent.fr?.galleryTitle || galleryCopy.fr.title,
        galleryDescription:
          storefrontContent.fr?.galleryDescription ||
          galleryCopy.fr.description,
      },
      es: {
        headline: storefrontContent.es?.headline || copy.es.hero,
        description: storefrontContent.es?.description || copy.es.sub,
        galleryTitle:
          storefrontContent.es?.galleryTitle || galleryCopy.es.title,
        galleryDescription:
          storefrontContent.es?.galleryDescription ||
          galleryCopy.es.description,
      },
      pt: {
        headline: storefrontContent.pt?.headline || copy.pt.hero,
        description: storefrontContent.pt?.description || copy.pt.sub,
        galleryTitle:
          storefrontContent.pt?.galleryTitle || galleryCopy.pt.title,
        galleryDescription:
          storefrontContent.pt?.galleryDescription ||
          galleryCopy.pt.description,
      },
      gallery: normalizeGallery(storefrontContent.gallery),
      heroVideo: isSafeMediaSource(storefrontContent.heroVideo)
        ? storefrontContent.heroVideo
        : defaultHeroVideo,
      heroImage: isSafeMediaSource(storefrontContent.heroImage)
        ? storefrontContent.heroImage
        : defaultHeroImage,
      whatsappNumber: storefrontContent.whatsappNumber || '',
      theme: {
        ...defaultStorefrontTheme,
        ...storefrontContent.theme,
      },
    });
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadProgress, setHeroUploadProgress] = useState(0);
  const [heroImageUploading, setHeroImageUploading] = useState(false);
  const [heroImageUploadProgress, setHeroImageUploadProgress] = useState(0);
  const [mediaUploadError, setMediaUploadError] = useState('');
  const galleryDraft =
    Array.isArray(contentDraft.gallery) && contentDraft.gallery.length
      ? contentDraft.gallery
      : defaultGalleryItems;
  const themeDraft = {
    ...defaultStorefrontTheme,
    ...contentDraft.theme,
  };
  const updateThemeColor = (
    key: keyof typeof defaultStorefrontTheme,
    value: string,
  ) => {
    setContentDraft((current) => ({
      ...current,
      theme: {
        ...defaultStorefrontTheme,
        ...current.theme,
        [key]: value,
      },
    }));
    setContentSaved(false);
  };
  const uploadHeroVideo = async (file: File) => {
    setHeroUploading(true);
    setHeroUploadProgress(0);
    setMediaUploadError('');
    try {
      const heroVideo = await uploadMedia(file, 'hero', (loaded, total) =>
        setHeroUploadProgress(
          total ? Math.min(100, Math.round((loaded / total) * 100)) : 0,
        ),
      );
      setContentDraft((current) => ({
        ...current,
        heroVideo: heroVideo.url,
      }));
      setContentSaved(false);
    } catch (error) {
      setMediaUploadError(
        error instanceof Error ? error.message : 'Video upload failed',
      );
    } finally {
      setHeroUploading(false);
      setHeroUploadProgress(0);
    }
  };
  const uploadHeroImage = async (file: File) => {
    setHeroImageUploading(true);
    setHeroImageUploadProgress(0);
    setMediaUploadError('');
    try {
      const heroImage = await uploadMedia(file, 'hero-image', (loaded, total) =>
        setHeroImageUploadProgress(
          total ? Math.min(100, Math.round((loaded / total) * 100)) : 0,
        ),
      );
      setContentDraft((current) => ({
        ...current,
        heroImage: heroImage.url,
      }));
      setContentSaved(false);
    } catch (error) {
      setMediaUploadError(
        error instanceof Error ? error.message : 'Image upload failed',
      );
    } finally {
      setHeroImageUploading(false);
      setHeroImageUploadProgress(0);
    }
  };
  return (
    <section className="admin-card content-form" hidden={!active}>
      {active && (
        <>
          <h3>Storefront content</h3>
          <label>
            Business WhatsApp number
            <input
              type="tel"
              value={contentDraft.whatsappNumber || ''}
              placeholder="+244 912 345 678"
              autoComplete="tel"
              onChange={(event) => {
                setContentSaved(false);
                setContentDraft({
                  ...contentDraft,
                  whatsappNumber: event.target.value,
                });
              }}
            />
            <small>
              Use the international country code. Leave this blank to hide
              WhatsApp buttons from the public site.
            </small>
            {Boolean(contentDraft.whatsappNumber) &&
              !normalizeWhatsAppNumber(contentDraft.whatsappNumber || '') && (
                <span className="form-notice error">
                  Enter a valid international phone number.
                </span>
              )}
          </label>
          <div className="content-language-tabs" aria-label="Content language">
            {(['en', 'fr', 'es', 'pt'] as Lang[]).map((locale) => (
              <button
                key={locale}
                className={contentLocale === locale ? 'active' : ''}
                onClick={() => setContentLocale(locale)}
              >
                {locale.toUpperCase()}
              </button>
            ))}
          </div>
          <label>
            Homepage headline
            <input
              value={
                contentDraft[contentLocale]?.headline ||
                copy[contentLocale].hero
              }
              onChange={(event) =>
                setContentDraft({
                  ...contentDraft,
                  [contentLocale]: {
                    ...contentDraft[contentLocale],
                    headline: event.target.value,
                    description:
                      contentDraft[contentLocale]?.description ||
                      copy[contentLocale].sub,
                  },
                })
              }
            />
          </label>
          <label>
            Homepage description
            <textarea
              value={
                contentDraft[contentLocale]?.description ||
                copy[contentLocale].sub
              }
              onChange={(event) =>
                setContentDraft({
                  ...contentDraft,
                  [contentLocale]: {
                    ...contentDraft[contentLocale],
                    headline:
                      contentDraft[contentLocale]?.headline ||
                      copy[contentLocale].hero,
                    description: event.target.value,
                  },
                })
              }
            />
          </label>
          <div className="content-section-title">
            <div>
              <h4>Theme &amp; appearance</h4>
              <p>
                These colors and hero media are applied to every visitor after
                you save. Use the preview to check contrast before publishing a
                change.
              </p>
            </div>
            <button
              type="button"
              className="theme-reset-button"
              onClick={() => {
                setContentDraft((current) => ({
                  ...current,
                  theme: { ...defaultStorefrontTheme },
                }));
                setContentSaved(false);
              }}
            >
              Reset colors
            </button>
          </div>
          <section className="theme-live-preview" aria-label="Theme preview">
            <header style={{ background: themeDraft.headerBackground }}>
              <b style={{ color: themeDraft.primaryColor }}>
                <i style={{ color: themeDraft.accentColor }}>JF</i>cars.
              </b>
              <span style={{ color: themeDraft.textColor }}>
                Buy · Rent · Parts
              </span>
            </header>
            <div style={{ background: themeDraft.heroBackground }}>
              <span>
                <small style={{ color: themeDraft.accentColor }}>
                  CENTRAL AFRICA’S CAR MARKET
                </small>
                <strong style={{ color: themeDraft.primaryColor }}>
                  {contentDraft[contentLocale]?.headline ||
                    copy[contentLocale].hero}
                </strong>
                <button
                  type="button"
                  tabIndex={-1}
                  style={{ background: themeDraft.buttonColor }}
                >
                  Search cars
                </button>
              </span>
              <Image
                src={
                  isSafeMediaSource(contentDraft.heroImage)
                    ? contentDraft.heroImage
                    : defaultHeroImage
                }
                alt="Hero poster preview"
                width={360}
                height={220}
                unoptimized
                sizes="240px"
              />
            </div>
            <footer style={{ background: themeDraft.brandSearchBackground }}>
              <b style={{ color: themeDraft.textColor }}>Browse makes</b>
              <span style={{ color: themeDraft.primaryColor }}>
                Toyota · BMW · Mercedes · Audi
              </span>
            </footer>
          </section>
          <div className="theme-color-grid">
            <ThemeColorControl
              label="Hero background"
              value={themeDraft.heroBackground}
              onChange={(value) => updateThemeColor('heroBackground', value)}
            />
            <ThemeColorControl
              label="Brand-search background"
              value={themeDraft.brandSearchBackground}
              onChange={(value) =>
                updateThemeColor('brandSearchBackground', value)
              }
            />
            <ThemeColorControl
              label="Primary brand color"
              value={themeDraft.primaryColor}
              onChange={(value) => updateThemeColor('primaryColor', value)}
            />
            <ThemeColorControl
              label="Accent color"
              value={themeDraft.accentColor}
              onChange={(value) => updateThemeColor('accentColor', value)}
            />
            <ThemeColorControl
              label="Header background"
              value={themeDraft.headerBackground}
              onChange={(value) => updateThemeColor('headerBackground', value)}
            />
            <ThemeColorControl
              label="Buttons and active tabs"
              value={themeDraft.buttonColor}
              onChange={(value) => updateThemeColor('buttonColor', value)}
            />
            <ThemeColorControl
              label="Main text color"
              value={themeDraft.textColor}
              onChange={(value) => updateThemeColor('textColor', value)}
            />
          </div>
          <div className="content-section-title">
            <div>
              <h4>Homepage hero poster</h4>
              <p>
                This image appears while the video loads and whenever a visitor
                pauses it. Upload a landscape JPG, PNG, WebP or AVIF image.
              </p>
            </div>
            <span>{heroImageUploading ? 'Uploading…' : 'Image'}</span>
          </div>
          <div className="admin-hero-media admin-hero-image">
            <Image
              src={
                isSafeMediaSource(contentDraft.heroImage)
                  ? contentDraft.heroImage
                  : defaultHeroImage
              }
              alt="Current homepage hero poster"
              width={640}
              height={420}
              unoptimized
              sizes="320px"
            />
            <div>
              <label className="media-upload-button">
                <Upload />
                {heroImageUploading
                  ? `Uploading image… ${heroImageUploadProgress}%`
                  : 'Upload hero image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={heroImageUploading}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void uploadHeroImage(file);
                  }}
                />
              </label>
              <label>
                Or use a hosted image URL
                <input
                  value={contentDraft.heroImage || ''}
                  placeholder="https://…/hero.webp"
                  onChange={(event) => {
                    setContentDraft({
                      ...contentDraft,
                      heroImage: event.target.value,
                    });
                    setContentSaved(false);
                  }}
                />
              </label>
              <small>Maximum 20 MB. WebP is recommended.</small>
            </div>
          </div>
          {heroImageUploading && (
            <output className="media-upload-progress">
              <progress max="100" value={heroImageUploadProgress} />
              <span>{heroImageUploadProgress}%</span>
            </output>
          )}
          <div className="content-section-title">
            <div>
              <h4>Homepage hero video</h4>
              <p>
                Upload an MP4 or WebM clip. It plays silently and keeps the
                current African-market image as its loading fallback. A
                web-ready 1080p export is recommended.
              </p>
            </div>
            <span>{heroUploading ? 'Uploading…' : 'Video'}</span>
          </div>
          <div className="admin-hero-media">
            <video
              src={contentDraft.heroVideo || defaultHeroVideo}
              poster={contentDraft.heroImage || defaultHeroImage}
              muted
              loop
              playsInline
              controls
              preload="none"
            />
            <div>
              <label className="media-upload-button">
                <Upload />
                {heroUploading
                  ? `Uploading video… ${heroUploadProgress}%`
                  : 'Upload hero video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  disabled={heroUploading}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void uploadHeroVideo(file);
                  }}
                />
              </label>
              <label>
                Or use a hosted video URL
                <input
                  value={contentDraft.heroVideo || ''}
                  placeholder="https://…/hero.mp4"
                  onChange={(event) => {
                    setContentDraft({
                      ...contentDraft,
                      heroVideo: event.target.value,
                    });
                    setContentSaved(false);
                  }}
                />
              </label>
              <small>Maximum 95 MB. Audio is muted on the homepage.</small>
            </div>
          </div>
          {heroUploading && (
            <output className="media-upload-progress">
              <progress max="100" value={heroUploadProgress} />
              <span>{heroUploadProgress}%</span>
            </output>
          )}
        </>
      )}
      <AdminShipmentJournal
        active={active}
        contentLocale={contentLocale}
        contentDraft={contentDraft}
        setContentDraft={setContentDraft}
        onMediaChanged={() => setContentSaved(false)}
        galleryUploading={galleryUploading}
        setGalleryUploading={setGalleryUploading}
        mediaUploadError={mediaUploadError}
        setMediaUploadError={setMediaUploadError}
      />
      {active && (
        <>
          <button
            disabled={
              galleryUploading ||
              heroUploading ||
              heroImageUploading ||
              !isSafeMediaSource(contentDraft.heroVideo) ||
              (Boolean(contentDraft.heroImage) &&
                !isSafeMediaSource(contentDraft.heroImage)) ||
              (Boolean(contentDraft.whatsappNumber) &&
                !normalizeWhatsAppNumber(contentDraft.whatsappNumber || '')) ||
              galleryDraft.some((item) => !isSafeMediaSource(item.image))
            }
            onClick={() => {
              setStorefrontContent(contentDraft);
              setContentSaved(true);
            }}
          >
            Save storefront changes
          </button>
          {contentSaved && (
            <p
              className={`form-notice ${persistenceStatus === 'error' ? 'error' : ''}`}
            >
              {persistenceStatus === 'saved' ? <Check /> : null}
              {persistenceStatus === 'saving'
                ? 'Saving storefront changes to the database…'
                : persistenceStatus === 'error'
                  ? 'Storefront changes were not saved. Review the error above and try again.'
                  : 'Storefront changes are saved to the shared database.'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
