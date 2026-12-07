import { env } from 'cloudflare:workers';
import { parseByteRange } from '@/lib/http-range';
import { limitRequestBody } from '@/lib/request-body';
import { ensureDatabase, json, requestUser, sameOrigin } from '@/lib/site-db';
import { publicListingCondition } from '@/lib/listing-store';
import { cardPhotoKey } from '@/lib/card-photo';

type RuntimeEnv = {
  MEDIA?: R2Bucket;
};

const mediaTypes = {
  'image/jpeg': { extension: 'jpg', maximum: 20 * 1024 * 1024 },
  'image/png': { extension: 'png', maximum: 20 * 1024 * 1024 },
  'image/webp': { extension: 'webp', maximum: 20 * 1024 * 1024 },
  'image/avif': { extension: 'avif', maximum: 20 * 1024 * 1024 },
  // Keep the request below Cloudflare's common 100 MB request ceiling while
  // allowing a useful, web-optimized hero video.
  'video/mp4': { extension: 'mp4', maximum: 95 * 1024 * 1024 },
  'video/webm': { extension: 'webm', maximum: 95 * 1024 * 1024 },
} as const;

type MediaType = keyof typeof mediaTypes;
type MediaPurpose =
  | 'gallery'
  | 'hero'
  | 'hero-image'
  | 'vehicle'
  | 'seller-photo';

function bucket() {
  const media = (env as unknown as RuntimeEnv).MEDIA;
  if (!media) throw new Error('JFcars media binding is unavailable');
  return media;
}

function safeKey(value: string | null) {
  if (!value || value.length > 220) return '';
  if (!value.startsWith('storefront/')) return '';
  return /^[a-z0-9/_-]+\.[a-z0-9]+$/i.test(value) ? value : '';
}

function matchesSignature(bytes: Uint8Array, type: MediaType) {
  const text = (start: number, end: number) =>
    String.fromCharCode(...bytes.slice(start, end));
  if (type === 'image/jpeg')
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png')
    return (
      bytes[0] === 0x89 &&
      text(1, 4) === 'PNG' &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  if (type === 'image/webp')
    return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
  if (type === 'image/avif')
    return text(4, 8) === 'ftyp' && ['avif', 'avis'].includes(text(8, 12));
  if (type === 'video/mp4')
    return text(4, 8) === 'ftyp' && !['avif', 'avis'].includes(text(8, 12));
  return (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  );
}

function requestedPurpose(request: Request): MediaPurpose | null {
  const headerPurpose = request.headers.get('x-upload-purpose')?.trim();
  const queryPurpose = new URL(request.url).searchParams.get('purpose')?.trim();
  if (headerPurpose && queryPurpose && headerPurpose !== queryPurpose)
    return null;
  const value = headerPurpose || queryPurpose;
  return value === 'gallery' ||
    value === 'hero' ||
    value === 'hero-image' ||
    value === 'vehicle' ||
    value === 'seller-photo'
    ? value
    : null;
}

function requestedName(request: Request) {
  const encoded = request.headers.get('x-upload-name');
  if (!encoded || encoded.length > 720) return '';
  try {
    const value = decodeURIComponent(encoded).normalize('NFKC').trim();
    if (!value || value === '.' || value === '..' || value.length > 180)
      return '';
    for (const character of value) {
      const code = character.charCodeAt(0);
      if (
        code < 0x20 ||
        code === 0x7f ||
        character === '/' ||
        character === '\\'
      )
        return '';
    }
    return value;
  } catch {
    return '';
  }
}

/**
 * Peeks only at the first bytes needed for signature validation, then replays
 * those chunks into a backpressure-aware stream. The complete file is never
 * buffered in the Worker.
 */
async function validateMediaStream(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  type: MediaType,
) {
  const reader = stream.getReader();
  const prefix = new Uint8Array(16);
  const replay: Uint8Array<ArrayBuffer>[] = [];
  let prefixLength = 0;

  try {
    while (prefixLength < prefix.byteLength) {
      const next = await reader.read();
      if (next.done) break;
      if (!next.value.byteLength) continue;
      replay.push(next.value);
      const copied = Math.min(
        next.value.byteLength,
        prefix.byteLength - prefixLength,
      );
      prefix.set(next.value.subarray(0, copied), prefixLength);
      prefixLength += copied;
    }

    if (prefixLength < prefix.byteLength || !matchesSignature(prefix, type)) {
      await reader.cancel('Invalid media signature');
      return null;
    }

    return new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        for (const chunk of replay) controller.enqueue(chunk);
      },
      async pull(controller) {
        try {
          const next = await reader.read();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        } catch (error) {
          controller.error(error);
        }
      },
      async cancel(reason) {
        await reader.cancel(reason);
      },
    });
  } catch (error) {
    await reader.cancel(error).catch(() => undefined);
    throw error;
  }
}

function sizeError(purpose: MediaPurpose, type?: MediaType) {
  return purpose === 'hero' || type?.startsWith('video/')
    ? 'Use an MP4 or WebM video up to 95 MB'
    : 'Use a JPG, PNG, WebP or AVIF image up to 20 MB';
}

async function canReadSellerPhoto(request: Request, key: string) {
  if (!key.startsWith('storefront/seller-photo/')) return true;
  const user = await requestUser(request);
  if (user?.role === 'admin') return true;
  if (
    user &&
    (await bucket().head(key))?.customMetadata?.uploadedBy === user.id
  )
    return true;
  const db = await ensureDatabase();
  const url = `/api/media?key=${encodeURIComponent(key)}`;
  return Boolean(
    await db
      .prepare(`SELECT 1 FROM vehicle_media JOIN vehicles
    ON vehicles.id = vehicle_media.vehicle_id
    WHERE vehicle_media.url = ? AND vehicles.available = 1 AND ${publicListingCondition} LIMIT 1`)
      .bind(url)
      .first(),
  );
}

function mediaHeaders(object: R2Object) {
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('accept-ranges', 'bytes');
  headers.set(
    'cache-control',
    object.key.startsWith('storefront/seller-photo/')
      ? 'private, no-store'
      : 'public, max-age=31536000, immutable',
  );
  headers.set('content-disposition', 'inline');
  headers.set('etag', object.httpEtag);
  headers.set('x-content-type-options', 'nosniff');
  return headers;
}

async function selectMediaKey(url: URL, key: string) {
  const card =
    url.searchParams.get('size') === 'card' ? cardPhotoKey(key) : null;
  return card && (await bucket().head(card)) ? card : key;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const source = safeKey(url.searchParams.get('key'));
    if (!source) return json({ error: 'Invalid media key' }, { status: 400 });
    if (!(await canReadSellerPhoto(request, source)))
      return json({ error: 'Media not found' }, { status: 404 });
    const key = await selectMediaKey(url, source);

    const rangeHeader = request.headers.get('range');
    if (rangeHeader) {
      const rangeRequest = new Headers({ range: rangeHeader });
      if (!parseByteRange(rangeHeader, Number.MAX_SAFE_INTEGER)) {
        const metadata = await bucket().head(key);
        if (!metadata)
          return json({ error: 'Media not found' }, { status: 404 });
        const headers = mediaHeaders(metadata);
        headers.set('content-range', `bytes */${metadata.size}`);
        headers.set('content-length', '0');
        return new Response(null, { status: 416, headers });
      }
      // Passing the Range header lets R2 fetch only the requested bytes. A
      // metadata lookup is needed only for malformed or unsatisfied ranges.
      const object = await bucket().get(key, { range: rangeRequest });
      if (!object) {
        const metadata = await bucket().head(key);
        if (!metadata)
          return json({ error: 'Media not found' }, { status: 404 });
        const headers = mediaHeaders(metadata);
        headers.set('content-range', `bytes */${metadata.size}`);
        headers.set('content-length', '0');
        return new Response(null, { status: 416, headers });
      }
      const range = parseByteRange(rangeHeader, object.size);
      if (!range) {
        await object.body.cancel('Unsatisfied media range');
        const headers = mediaHeaders(object);
        headers.set('content-range', `bytes */${object.size}`);
        headers.set('content-length', '0');
        return new Response(null, { status: 416, headers });
      }
      const headers = mediaHeaders(object);
      const end = range.offset + range.length - 1;
      headers.set(
        'content-range',
        `bytes ${range.offset}-${end}/${object.size}`,
      );
      headers.set('content-length', String(range.length));
      return new Response(object.body, { status: 206, headers });
    }

    const object = await bucket().get(key);
    if (!object) return json({ error: 'Media not found' }, { status: 404 });
    const headers = mediaHeaders(object);
    headers.set('content-length', String(object.size));
    return new Response(object.body, { headers });
  } catch {
    return json({ error: 'Media service unavailable' }, { status: 503 });
  }
}

export async function HEAD(request: Request) {
  try {
    const url = new URL(request.url);
    const source = safeKey(url.searchParams.get('key'));
    if (!source) return json({ error: 'Invalid media key' }, { status: 400 });
    if (!(await canReadSellerPhoto(request, source)))
      return json({ error: 'Media not found' }, { status: 404 });
    const key = await selectMediaKey(url, source);
    const object = await bucket().head(key);
    if (!object) return json({ error: 'Media not found' }, { status: 404 });
    const headers = mediaHeaders(object);
    headers.set('content-length', String(object.size));
    return new Response(null, { headers });
  } catch {
    return json({ error: 'Media service unavailable' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: 'Request origin is not allowed' }, { status: 403 });
  const uploader = await requestUser(request);
  const purpose = requestedPurpose(request);
  if (!purpose)
    return json({ error: 'Choose a valid upload purpose' }, { status: 400 });
  if (!uploader || (purpose !== 'seller-photo' && uploader.role !== 'admin'))
    return json({ error: 'Upload authorization required' }, { status: 403 });

  const originalName = requestedName(request);
  if (!originalName)
    return json({ error: 'Choose a valid file name' }, { status: 400 });

  const type = request.headers.get('content-type')?.trim().toLowerCase() as
    | MediaType
    | undefined;
  const rule = type ? mediaTypes[type] : undefined;
  if (!type || !rule)
    return json(
      {
        error:
          purpose === 'hero'
            ? 'The hero requires an MP4 or WebM video'
            : purpose === 'gallery'
              ? 'Use a JPG, PNG, WebP, AVIF, MP4 or WebM file'
              : 'Use a JPG, PNG, WebP or AVIF image',
      },
      { status: 400 },
    );
  if (purpose === 'hero' && !type.startsWith('video/'))
    return json({ error: 'The hero requires a video file' }, { status: 400 });
  if (
    (purpose === 'vehicle' ||
      purpose === 'hero-image' ||
      purpose === 'seller-photo') &&
    !type.startsWith('image/')
  )
    return json(
      {
        error:
          purpose === 'hero-image'
            ? 'The hero poster requires an image file'
            : 'Vehicle uploads require image files',
      },
      { status: 400 },
    );

  const cardSource = request.headers.get('x-card-source');
  const variantKey = cardSource ? cardPhotoKey(cardSource) : null;
  if (
    cardSource !== null &&
    (!variantKey ||
      !cardSource.startsWith(`storefront/${purpose}/`) ||
      type !== 'image/webp')
  ) {
    return json(
      { error: 'Choose a valid photo for this thumbnail' },
      { status: 400 },
    );
  }
  const limited = limitRequestBody(
    request,
    variantKey ? 128_000 : rule.maximum,
  );
  if (!limited.ok)
    return json(
      {
        error:
          limited.status === 413
            ? variantKey
              ? 'Use a thumbnail up to 128 KB'
              : sizeError(purpose, type)
            : limited.error,
      },
      { status: limited.status },
    );
  if (limited.declaredLength === null) {
    await limited.stream.cancel('Upload length is required');
    return json(
      { error: 'The upload size could not be determined' },
      { status: 400 },
    );
  }
  if (limited.declaredLength < 16) {
    await limited.stream.cancel('Invalid media file');
    return json({ error: 'The file content is not valid' }, { status: 400 });
  }

  try {
    if (
      cardSource &&
      (await bucket().head(cardSource))?.customMetadata?.uploadedBy !==
        uploader.id
    ) {
      await limited.stream.cancel('Thumbnail source not found');
      return json({ error: 'Photo not found' }, { status: 404 });
    }
    if (purpose === 'seller-photo' && !variantKey) {
      const db = await ensureDatabase();
      const day = Math.floor(Date.now() / 86_400_000);
      const counted = await db
        .prepare(`INSERT INTO request_limits (key, window_start, count)
        VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET
        count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
        window_start = excluded.window_start
        WHERE window_start != excluded.window_start OR count < 12`)
        .bind(`seller-photo:${uploader.id}`, day)
        .run();
      if (!counted.meta.changes) {
        await limited.stream.cancel('Seller photo limit reached');
        return json(
          { error: 'Daily photo upload limit reached' },
          { status: 429 },
        );
      }
    }
    const upload = await validateMediaStream(limited.stream, type);
    if (!upload)
      return json({ error: 'The file content is not valid' }, { status: 400 });
    const key =
      variantKey ??
      `storefront/${purpose}/${Date.now()}-${crypto.randomUUID()}.${rule.extension}`;
    const metadata = {
      httpMetadata: {
        contentType: type,
        cacheControl: 'public, max-age=31536000, immutable',
      },
      customMetadata: {
        originalName,
        uploadedBy: uploader.id,
      },
    };
    if (variantKey) {
      // The small thumbnail has its own body limit and can be buffered for an
      // atomic create-only write, so its immutable URL can never be overwritten.
      const thumbnail = await new Response(upload).arrayBuffer();
      if (thumbnail.byteLength !== limited.declaredLength)
        return json(
          { error: 'The uploaded file size does not match the request' },
          { status: 400 },
        );
      const stored = await bucket().put(key, thumbnail, {
        ...metadata,
        onlyIf: { etagDoesNotMatch: '*' },
      });
      if (!stored)
        return json({ error: 'Thumbnail already exists' }, { status: 409 });
    } else {
      // Re-attach the validated length so R2 accepts the transformed stream.
      const fixed = new FixedLengthStream(limited.declaredLength);
      await Promise.all([
        upload.pipeTo(fixed.writable),
        bucket().put(key, fixed.readable, metadata),
      ]);
    }
    return json({
      ok: true,
      url: cardSource
        ? `/api/media?key=${encodeURIComponent(cardSource)}&size=card`
        : `/api/media?key=${encodeURIComponent(key)}`,
      type,
      mediaType: type.startsWith('video/') ? 'video' : 'image',
      bytes: limited.byteLength(),
    });
  } catch (error) {
    if (limited.limitExceeded())
      return json(
        {
          error: variantKey
            ? 'Use a thumbnail up to 128 KB'
            : sizeError(purpose, type),
        },
        { status: 413 },
      );
    const message = error instanceof Error ? error.message : '';
    if (
      /FixedLengthStream|fixed.?length|too (?:many|few) bytes|expected .*bytes/i.test(
        message,
      )
    )
      return json(
        { error: 'The uploaded file size does not match the request' },
        { status: 400 },
      );
    return json({ error: 'Media upload failed' }, { status: 503 });
  }
}
