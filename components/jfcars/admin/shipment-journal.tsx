import { copy, galleryCopy } from '../translations';
import Image from 'next/image';
import { defaultGalleryItems } from '../gallery-content';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { Package, Play, Plus, Trash2, Upload } from 'lucide-react';
import {
  galleryItemLimit,
  galleryStatuses,
  type GalleryStatus,
  isSafeMediaSource,
} from '@/lib/storefront-content';
import {
  type GalleryItem,
  type GallerySection,
  type Lang,
  type StorefrontContent,
  gallerySections,
} from '@/components/jfcars/config';
import {
  galleryUploadConcurrency,
  uploadMedia,
  type UploadProgress,
} from './upload-media';

const adminGalleryPageSize = 24;

export function AdminShipmentJournal({
  active,
  contentLocale,
  contentDraft,
  setContentDraft,
  onMediaChanged,
  galleryUploading,
  setGalleryUploading,
  mediaUploadError,
  setMediaUploadError,
}: {
  active: boolean;
  contentLocale: Lang;
  contentDraft: StorefrontContent;
  setContentDraft: Dispatch<SetStateAction<StorefrontContent>>;
  onMediaChanged: () => void;
  galleryUploading: boolean;
  setGalleryUploading: (value: boolean) => void;
  mediaUploadError: string;
  setMediaUploadError: (value: string) => void;
}) {
  const [adminGallerySection, setAdminGallerySection] =
    useState<GallerySection>('all');
  const [galleryUploadProgress, setGalleryUploadProgress] =
    useState<UploadProgress | null>(null);
  const [adminGalleryVisibleCount, setAdminGalleryVisibleCount] =
    useState(adminGalleryPageSize);
  const galleryDraft =
    Array.isArray(contentDraft.gallery) && contentDraft.gallery.length
      ? contentDraft.gallery
      : defaultGalleryItems;
  const galleryVideoCount = galleryDraft.filter(
    (item) => item.mediaType === 'video',
  ).length;
  const galleryImageCount = galleryDraft.length - galleryVideoCount;
  const adminSection =
    gallerySections.find((entry) => entry.id === adminGallerySection) ||
    gallerySections[0];
  const visibleGalleryDraft = galleryDraft
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => adminSection.statuses.includes(item.status))
    .reverse();
  const renderedGalleryDraft = visibleGalleryDraft.slice(
    0,
    adminGalleryVisibleCount,
  );
  const updateGalleryDetails = (index: number, details: Partial<GalleryItem>) =>
    setContentDraft((current) => ({
      ...current,
      gallery: (Array.isArray(current.gallery) && current.gallery.length
        ? current.gallery
        : defaultGalleryItems
      ).map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...details } : item,
      ),
    }));
  const updateGalleryImage = (index: number, image: string) =>
    updateGalleryDetails(index, { image });
  const updateGalleryCaption = (index: number, caption: string) =>
    setContentDraft((current) => ({
      ...current,
      gallery: (Array.isArray(current.gallery) && current.gallery.length
        ? current.gallery
        : defaultGalleryItems
      ).map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              captions: { ...item.captions, [contentLocale]: caption },
            }
          : item,
      ),
    }));
  const updateGalleryComment = (index: number, comment: string) =>
    setContentDraft((current) => ({
      ...current,
      gallery: (Array.isArray(current.gallery) && current.gallery.length
        ? current.gallery
        : defaultGalleryItems
      ).map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              comments: { ...item.comments, [contentLocale]: comment },
            }
          : item,
      ),
    }));
  const replaceGalleryMedia = async (index: number, file: File) => {
    setGalleryUploading(true);
    setGalleryUploadProgress({ completed: 0, failed: 0, percent: 0, total: 1 });
    setMediaUploadError('');
    try {
      const media = await uploadMedia(file, 'gallery', (loaded, total) =>
        setGalleryUploadProgress({
          completed: loaded >= total ? 1 : 0,
          failed: 0,
          percent: total ? Math.round((loaded / total) * 100) : 0,
          total: 1,
        }),
      );
      updateGalleryDetails(index, {
        image: media.url,
        mediaType: media.mediaType,
      });
      onMediaChanged();
    } catch (error) {
      setMediaUploadError(
        error instanceof Error ? error.message : 'Media upload failed',
      );
    } finally {
      setGalleryUploading(false);
      setGalleryUploadProgress(null);
    }
  };
  const uploadGalleryPhotos = async (files: File[]) => {
    const available = galleryItemLimit - galleryDraft.length;
    const selected = files.slice(0, Math.max(0, available));
    if (!selected.length) return;
    const status =
      adminGallerySection === 'all'
        ? 'ready_to_load'
        : adminSection.statuses[0];
    setGalleryUploading(true);
    setGalleryUploadProgress({
      completed: 0,
      failed: 0,
      percent: 0,
      total: selected.length,
    });
    setMediaUploadError('');
    const uploaded: GalleryItem[] = [];
    const errors: string[] = [];
    const progressByFile = new Map<number, number>();
    let completed = 0;
    const batchReference = `JF-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const updateProgress = () => {
      const loadedBytes = Array.from(progressByFile.values()).reduce(
        (total, bytes) => total + bytes,
        0,
      );
      const totalBytes = selected.reduce((total, file) => total + file.size, 0);
      setGalleryUploadProgress({
        completed,
        failed: errors.length,
        percent: totalBytes
          ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
          : 0,
        total: selected.length,
      });
    };
    let nextFile = 0;
    const worker = async () => {
      while (nextFile < selected.length) {
        const index = nextFile++;
        const file = selected[index];
        try {
          const media = await uploadMedia(file, 'gallery', (loaded) => {
            progressByFile.set(index, Math.min(loaded, file.size));
            updateProgress();
          });
          const fileTitle = file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[-_]+/g, ' ')
            .trim();
          uploaded[index] = {
            id: `gallery-${crypto.randomUUID()}`,
            image: media.url,
            mediaType: media.mediaType,
            captions: {
              en: fileTitle || 'Shipment photo update',
              fr: fileTitle || 'Mise à jour photo de l’expédition',
              es: fileTitle || 'Actualización fotográfica del envío',
              pt: fileTitle || 'Actualização fotográfica do envio',
            },
            comments: {
              en: 'Add an operations note for this update.',
              fr: 'Ajoutez une note opérationnelle pour cette mise à jour.',
              es: 'Añade una nota operativa para esta actualización.',
              pt: 'Adicione uma nota operacional para esta actualização.',
            },
            status,
            date: new Date().toISOString().slice(0, 10),
            location: '',
            reference: batchReference,
          };
        } catch (error) {
          errors.push(
            `${file.name}: ${error instanceof Error ? error.message : 'upload failed'}`,
          );
        } finally {
          progressByFile.set(index, file.size);
          completed += 1;
          updateProgress();
        }
      }
    };
    try {
      await Promise.all(
        Array.from(
          { length: Math.min(galleryUploadConcurrency, selected.length) },
          () => worker(),
        ),
      );
      const successfulUploads = uploaded.filter(Boolean);
      if (successfulUploads.length) {
        setContentDraft((current) => ({
          ...current,
          gallery: [
            ...(Array.isArray(current.gallery) && current.gallery.length
              ? current.gallery
              : defaultGalleryItems),
            ...successfulUploads,
          ].slice(0, galleryItemLimit),
        }));
        onMediaChanged();
      }
      const skipped = files.length - selected.length;
      if (errors.length || skipped > 0) {
        const failureSummary = errors.slice(0, 3).join(' · ');
        setMediaUploadError(
          [
            errors.length
              ? `${errors.length} of ${selected.length} uploads failed. ${failureSummary}`
              : '',
            skipped > 0
              ? `${skipped} file${skipped === 1 ? ' was' : 's were'} skipped because the gallery is full.`
              : '',
          ]
            .filter(Boolean)
            .join(' '),
        );
      }
    } catch (error) {
      setMediaUploadError(
        error instanceof Error ? error.message : 'Media upload failed',
      );
    } finally {
      setGalleryUploading(false);
      setGalleryUploadProgress(null);
    }
  };
  const addGalleryPhoto = () => {
    if (galleryDraft.length >= galleryItemLimit) return;
    const status =
      adminGallerySection === 'all'
        ? 'ready_to_load'
        : adminSection.statuses[0];
    setContentDraft((current) => ({
      ...current,
      gallery: [
        ...(Array.isArray(current.gallery) && current.gallery.length
          ? current.gallery
          : defaultGalleryItems),
        {
          id: `gallery-${Date.now()}`,
          image: '/jfcars-gallery-loading.webp',
          mediaType: 'image',
          captions: {
            en: 'New gallery photo',
            fr: 'Nouvelle photo de la galerie',
            es: 'Nueva foto de la galería',
            pt: 'Nova fotografia da galeria',
          },
          comments: {
            en: 'Add an operations note for this update.',
            fr: 'Ajoutez une note opérationnelle pour cette mise à jour.',
            es: 'Añade una nota operativa para esta actualización.',
            pt: 'Adicione uma nota operacional para esta actualização.',
          },
          status,
          date: new Date().toISOString().slice(0, 10),
          location: '',
          reference: '',
        },
      ],
    }));
  };
  const removeGalleryPhoto = (index: number) => {
    if (galleryDraft.length <= 1) return;
    setContentDraft((current) => ({
      ...current,
      gallery: (Array.isArray(current.gallery) && current.gallery.length
        ? current.gallery
        : defaultGalleryItems
      ).filter((_, itemIndex) => itemIndex !== index),
    }));
  };
  if (!active) return null;
  return (
    <>
      <div className="content-section-title">
        <div>
          <h4>Shipment journal</h4>
          <p>
            Upload real loading, departure, transit, arrival and local stock
            photos or short videos. For the fastest pages, use WebP photos at
            2560 px or less and web-ready MP4 or WebM clips. Do not include
            customer information.
          </p>
        </div>
        <span>
          {galleryImageCount} photos · {galleryVideoCount} videos ·{' '}
          {galleryDraft.length} / {galleryItemLimit} entries
        </span>
      </div>
      <label>
        Gallery heading
        <input
          value={
            contentDraft[contentLocale]?.galleryTitle ||
            galleryCopy[contentLocale].title
          }
          onChange={(event) =>
            setContentDraft({
              ...contentDraft,
              [contentLocale]: {
                ...contentDraft[contentLocale],
                headline:
                  contentDraft[contentLocale]?.headline ||
                  copy[contentLocale].hero,
                description:
                  contentDraft[contentLocale]?.description ||
                  copy[contentLocale].sub,
                galleryTitle: event.target.value,
              },
            })
          }
        />
      </label>
      <label>
        Gallery description
        <textarea
          value={
            contentDraft[contentLocale]?.galleryDescription ||
            galleryCopy[contentLocale].description
          }
          onChange={(event) =>
            setContentDraft({
              ...contentDraft,
              [contentLocale]: {
                ...contentDraft[contentLocale],
                headline:
                  contentDraft[contentLocale]?.headline ||
                  copy[contentLocale].hero,
                description:
                  contentDraft[contentLocale]?.description ||
                  copy[contentLocale].sub,
                galleryDescription: event.target.value,
              },
            })
          }
        />
      </label>
      <nav
        className="admin-gallery-tabs"
        aria-label="Shipment journal category"
      >
        {gallerySections.map((section) => {
          const count = galleryDraft.filter((item) =>
            section.statuses.includes(item.status),
          ).length;
          return (
            <button
              type="button"
              key={section.id}
              aria-pressed={adminGallerySection === section.id}
              className={adminGallerySection === section.id ? 'active' : ''}
              onClick={() => {
                setAdminGallerySection(section.id);
                setAdminGalleryVisibleCount(adminGalleryPageSize);
              }}
            >
              {galleryCopy[contentLocale].sections[section.id]}
              <span>{count}</span>
            </button>
          );
        })}
      </nav>
      <div className="gallery-admin-actions">
        <label className="media-upload-button">
          <Upload />
          {galleryUploading
            ? 'Uploading media…'
            : `Upload photos or videos to ${galleryCopy[contentLocale].sections[adminGallerySection]}`}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
            multiple
            disabled={
              galleryUploading || galleryDraft.length >= galleryItemLimit
            }
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files || []);
              event.currentTarget.value = '';
              if (files.length) void uploadGalleryPhotos(files);
            }}
          />
        </label>
        <button
          type="button"
          className="gallery-admin-add"
          disabled={galleryDraft.length >= galleryItemLimit}
          onClick={addGalleryPhoto}
        >
          <Plus /> Add entry by URL
        </button>
      </div>
      {mediaUploadError && (
        <p className="admin-sync-error" role="alert">
          {mediaUploadError}
        </p>
      )}
      {galleryUploadProgress && (
        <output className="media-upload-progress">
          <progress max="100" value={galleryUploadProgress.percent} />
          <span>
            {galleryUploadProgress.completed} / {galleryUploadProgress.total}{' '}
            processed · {galleryUploadProgress.percent}%
            {galleryUploadProgress.failed
              ? ` · ${galleryUploadProgress.failed} failed`
              : ''}
          </span>
        </output>
      )}
      <div className="gallery-admin-list">
        {renderedGalleryDraft.map(({ item, index }) => {
          const mediaReady = isSafeMediaSource(item.image);
          const mediaType = item.mediaType || 'image';
          return (
            <article key={item.id}>
              {mediaReady && mediaType === 'image' ? (
                <Image
                  src={item.image}
                  alt=""
                  width={300}
                  height={200}
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  sizes="130px"
                />
              ) : mediaReady ? (
                <span className="gallery-admin-video-tile">
                  <Play /> Video
                </span>
              ) : (
                <span>Media URL required</span>
              )}
              <div>
                <b>Update {index + 1}</b>
                <div className="gallery-admin-meta">
                  <label>
                    Shipment stage
                    <select
                      value={item.status}
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          status: event.target.value as GalleryStatus,
                        })
                      }
                    >
                      {galleryStatuses.map((status) => (
                        <option key={status} value={status}>
                          {galleryCopy[contentLocale].statuses[status]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Media type
                    <select
                      value={mediaType}
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          mediaType: event.target.value as 'image' | 'video',
                        })
                      }
                    >
                      <option value="image">Photo</option>
                      <option value="video">Video</option>
                    </select>
                  </label>
                  <label>
                    Update date
                    <input
                      type="date"
                      value={item.date}
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          date: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Departure date
                    <input
                      type="date"
                      value={item.departureDate || ''}
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          departureDate: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Estimated arrival (ETA)
                    <input
                      type="date"
                      value={item.eta || ''}
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          eta: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Location
                    <input
                      value={item.location}
                      maxLength={100}
                      placeholder="e.g. Port of Pointe-Noire"
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          location: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Shipment / batch reference
                    <input
                      value={item.reference}
                      maxLength={100}
                      placeholder="e.g. JF-SEP-01"
                      onChange={(event) =>
                        updateGalleryDetails(index, {
                          reference: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <label>
                  Photo/video URL or existing media path
                  <input
                    value={item.image}
                    onChange={(event) =>
                      updateGalleryImage(index, event.target.value)
                    }
                  />
                </label>
                <label className="gallery-replace-upload">
                  <Upload /> Replace with uploaded media
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
                    disabled={galleryUploading}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (file) void replaceGalleryMedia(index, file);
                    }}
                  />
                </label>
                <label>
                  {contentLocale.toUpperCase()} media title
                  <input
                    value={item.captions[contentLocale] || ''}
                    maxLength={140}
                    onChange={(event) =>
                      updateGalleryCaption(index, event.target.value)
                    }
                  />
                </label>
                <label>
                  {contentLocale.toUpperCase()} team comment
                  <textarea
                    value={item.comments[contentLocale] || ''}
                    maxLength={600}
                    rows={3}
                    onChange={(event) =>
                      updateGalleryComment(index, event.target.value)
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                aria-label={`Remove media ${index + 1}`}
                disabled={galleryDraft.length <= 1}
                onClick={() => removeGalleryPhoto(index)}
              >
                <Trash2 />
              </button>
            </article>
          );
        })}
        {!visibleGalleryDraft.length && (
          <div className="gallery-admin-empty">
            <Package />
            <p>No media in this category yet.</p>
          </div>
        )}
      </div>
      {visibleGalleryDraft.length > adminGalleryVisibleCount && (
        <button
          type="button"
          className="gallery-admin-load-more"
          onClick={() =>
            setAdminGalleryVisibleCount((count) => count + adminGalleryPageSize)
          }
        >
          Load{' '}
          {Math.min(
            adminGalleryPageSize,
            visibleGalleryDraft.length - adminGalleryVisibleCount,
          )}{' '}
          more
        </button>
      )}
    </>
  );
}
