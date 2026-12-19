// Re-encode an image to a chosen format and trigger a download. Shared by the
// Image tool's results lightbox and the Media library, so "Save as PNG/JPG/WEBP"
// behaves identically in both. Runs in the browser (uses canvas + anchor click).
// The source may be a data URL or a same-origin URL (e.g. /api/media/<id>);
// same-origin sources don't taint the canvas.

export type SaveFormat = "png" | "jpeg" | "webp";

/** Load an image; falls back to onload where decode() rejects large images. */
async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    if (img.complete && img.naturalWidth > 0) return img;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not load the image to save."));
    });
    return img;
  }
}

/** The image bytes as a Blob, if `src` is already in the requested format. */
async function sameFormatBlob(
  src: string,
  format: SaveFormat
): Promise<Blob | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.type === `image/${format}` ? blob : null;
  } catch {
    return null;
  }
}

async function reencode(src: string, format: SaveFormat): Promise<Blob> {
  const img = await loadImage(src);

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");

  // JPEG has no alpha channel; paint a white background first.
  if (format === "jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const mime = `image/${format}`;
  const quality = format === "png" ? undefined : 0.95;

  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, mime, quality)
  );
  // Some browsers silently fall back to PNG for formats they can't encode.
  if (!blob || blob.type !== mime) {
    throw new Error(`This browser cannot export ${format.toUpperCase()}.`);
  }
  return blob;
}

export async function downloadImageAs(
  src: string,
  baseName: string,
  format: SaveFormat
): Promise<void> {
  // Already in the requested format: save the original bytes as-is (fast, and
  // no quality loss). Otherwise re-encode through a canvas.
  const blob =
    (await sameFormatBlob(src, format)) ?? (await reencode(src, format));

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const ext = format === "jpeg" ? "jpg" : format;
  a.download = `${baseName}.${ext}`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoking immediately cancels the download in Safari and Firefox; give the
  // browser time to start reading the blob first.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
