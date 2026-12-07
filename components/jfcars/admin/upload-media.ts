export const galleryUploadConcurrency = 3;
const maximumGalleryFileBytes = 20 * 1024 * 1024;
const maximumHeroFileBytes = 95 * 1024 * 1024;

export type UploadProgress = {
  completed: number;
  failed: number;
  percent: number;
  total: number;
};

type UploadedMedia = {
  url: string;
  type: string;
  mediaType: 'image' | 'video';
};

type UploadPurpose =
  | 'gallery'
  | 'hero'
  | 'hero-image'
  | 'vehicle'
  | 'seller-photo';

export async function uploadMedia(
  file: File,
  purpose: UploadPurpose,
  onProgress?: (loaded: number, total: number) => void,
) {
  const isVideo = file.type === 'video/mp4' || file.type === 'video/webm';
  const maximumBytes = isVideo ? maximumHeroFileBytes : maximumGalleryFileBytes;
  const allowedTypes =
    purpose === 'hero'
      ? ['video/mp4', 'video/webm']
      : purpose === 'gallery'
        ? [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/avif',
            'video/mp4',
            'video/webm',
          ]
        : ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      purpose === 'hero'
        ? 'Use an MP4 or WebM video up to 95 MB'
        : purpose === 'gallery'
          ? 'Use a JPG, PNG, WebP or AVIF image up to 20 MB, or an MP4 or WebM video up to 95 MB'
          : 'Use a JPG, PNG, WebP or AVIF image up to 20 MB',
    );
  }
  if (!file.size || file.size > maximumBytes) {
    throw new Error(
      purpose === 'hero'
        ? 'Use an MP4 or WebM video up to 95 MB'
        : isVideo
          ? 'Use an MP4 or WebM video up to 95 MB'
          : 'Use a JPG, PNG, WebP or AVIF image up to 20 MB',
    );
  }

  const { photo, card } = isVideo
    ? { photo: file, card: null }
    : await import('./resize-photo').then(({ resizePhoto }) =>
        resizePhoto(file, purpose === 'vehicle' || purpose === 'seller-photo'),
      );
  const totalBytes = photo.size + (card?.size ?? 0);
  const report = (loaded: number) =>
    onProgress?.(Math.round((file.size * loaded) / totalBytes), file.size);
  const uploaded = await postMedia(photo, file.name, purpose, report);
  if (card) {
    const sourceKey = new URL(
      uploaded.url,
      window.location.origin,
    ).searchParams.get('key');
    if (sourceKey) {
      await postMedia(
        card,
        file.name,
        purpose,
        (loaded) => report(photo.size + loaded),
        sourceKey,
      ).catch(() => undefined); // The original still works if the thumbnail upload fails.
    }
  }
  report(totalBytes);
  return uploaded;
}

function postMedia(
  file: Blob,
  name: string,
  purpose: UploadPurpose,
  onProgress: (loaded: number) => void,
  sourceKey?: string,
) {
  return new Promise<UploadedMedia>((resolve, reject) => {
    const request = new XMLHttpRequest();
    let lastProgressReport = 0;
    request.open('POST', '/api/media');
    request.setRequestHeader('content-type', file.type);
    request.setRequestHeader('x-upload-purpose', purpose);
    request.setRequestHeader('x-upload-name', encodeURIComponent(name));
    if (sourceKey) request.setRequestHeader('x-card-source', sourceKey);
    request.upload.addEventListener('progress', (event) => {
      const now = performance.now();
      if (now - lastProgressReport >= 120 || event.loaded >= file.size) {
        lastProgressReport = now;
        onProgress(event.loaded);
      }
    });
    request.addEventListener('load', () => {
      let result: {
        error?: string;
        mediaType?: 'image' | 'video';
        type?: string;
        url?: string;
      } | null = null;
      try {
        result = JSON.parse(request.responseText) as {
          error?: string;
          mediaType?: 'image' | 'video';
          type?: string;
          url?: string;
        };
      } catch {
        result = null;
      }
      if (request.status >= 200 && request.status < 300 && result?.url) {
        onProgress(file.size);
        resolve({
          url: result.url,
          type: result.type || file.type,
          mediaType:
            result.mediaType ||
            (file.type.startsWith('video/') ? 'video' : 'image'),
        });
      } else {
        reject(new Error(result?.error || 'Media upload failed'));
      }
    });
    request.addEventListener('error', () =>
      reject(new Error('The upload connection was interrupted')),
    );
    request.addEventListener('abort', () =>
      reject(new Error('The upload was cancelled')),
    );
    request.send(file);
  });
}
