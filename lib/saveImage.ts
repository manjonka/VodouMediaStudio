// Re-encode an image to a chosen format and trigger a download. Shared by the
// Image tool's results lightbox and the Media library, so "Save as PNG/JPG/WEBP"
// behaves identically in both. Runs in the browser (uses canvas + anchor click).
// The source may be a data URL or a same-origin URL (e.g. /api/media/<id>);
// same-origin sources don't taint the canvas.

export type SaveFormat = "png" | "jpeg" | "webp";

export async function downloadImageAs(
  src: string,
  baseName: string,
  format: SaveFormat
): Promise<void> {
  const img = new Image();
  img.src = src;
  await img.decode();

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
  if (!blob) {
    throw new Error(`This browser cannot export ${format.toUpperCase()}.`);
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const ext = format === "jpeg" ? "jpg" : format;
  a.download = `${baseName}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
