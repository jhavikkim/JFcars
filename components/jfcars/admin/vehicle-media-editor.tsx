import Image from 'next/image';
import { Upload, X } from 'lucide-react';
import { vehicleImageLimit } from '@/lib/storefront-content';
import type { UploadProgress } from './upload-media';

export function VehicleMediaEditor({
  images,
  setImages,
  uploading,
  progress,
  error,
  onFiles,
}: {
  images: string[];
  setImages: (images: string[]) => void;
  uploading: boolean;
  progress: UploadProgress | null;
  error: string;
  onFiles: (files: File[]) => void;
}) {
  return (
    <section className="vehicle-media-editor">
      <div>
        <b>Vehicle photo gallery</b>
        <small>
          Upload up to {vehicleImageLimit} JPG, PNG, WebP or AVIF photos (20 MB
          each). WebP at 2560 px or less is recommended. The first photo is used
          as the listing cover.
        </small>
      </div>
      <label className="media-upload-button">
        <Upload />
        {uploading ? 'Uploading vehicle photos…' : 'Upload vehicle photos'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          disabled={uploading || images.length >= vehicleImageLimit}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files || []);
            event.currentTarget.value = '';
            if (files.length) onFiles(files);
          }}
        />
      </label>
      {progress && (
        <output className="media-upload-progress">
          <progress max="100" value={progress.percent} />
          <span>
            {progress.completed} / {progress.total} processed ·{' '}
            {progress.percent}%
            {progress.failed ? ` · ${progress.failed} failed` : ''}
          </span>
        </output>
      )}
      {error && (
        <p className="admin-sync-error" role="alert">
          {error}
        </p>
      )}
      {images.length > 0 && (
        <div className="vehicle-media-previews">
          {images.slice(0, 12).map((image, index) => (
            <figure key={`${image}-${index}`}>
              <Image
                src={image}
                alt=""
                width={180}
                height={120}
                unoptimized
                loading="lazy"
                decoding="async"
                sizes="90px"
              />
              <figcaption>{index === 0 ? 'Cover' : index + 1}</figcaption>
              <button
                type="button"
                aria-label={`Remove vehicle photo ${index + 1}`}
                onClick={() =>
                  setImages(
                    images.filter((_, imageIndex) => imageIndex !== index),
                  )
                }
              >
                <X />
              </button>
            </figure>
          ))}
          {images.length > 12 && <span>+{images.length - 12} more</span>}
        </div>
      )}
    </section>
  );
}
