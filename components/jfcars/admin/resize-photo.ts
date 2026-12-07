async function encodePhoto(
  image: HTMLImageElement,
  maximumEdge: number,
  targetBytes: number,
) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const initialScale = Math.min(
    1,
    maximumEdge / Math.max(image.naturalWidth, image.naturalHeight),
  );
  let best: Blob | null = null;

  try {
    for (const size of [1, 0.8, 0.65]) {
      canvas.width = Math.max(
        1,
        Math.round(image.naturalWidth * initialScale * size),
      );
      canvas.height = Math.max(
        1,
        Math.round(image.naturalHeight * initialScale * size),
      );
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.84, 0.7, 0.55]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', quality),
        );
        if (!blob?.size || blob.type !== 'image/webp') return null;
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= targetBytes) return blob;
      }
    }
    return best;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function resizePhoto(file: File, withCard: boolean) {
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const full = await encodePhoto(image, 1600, 300_000);
    const card = withCard ? await encodePhoto(image, 640, 80_000) : null;
    const requiresResize =
      Math.max(image.naturalWidth, image.naturalHeight) > 1600;
    const photo =
      full && (requiresResize || full.size < file.size) ? full : file;
    return { photo, card: card && card.size < photo.size ? card : null };
  } catch {
    // The original upload still works when a browser cannot decode or encode the file.
    return { photo: file, card: null };
  } finally {
    URL.revokeObjectURL(source);
  }
}
