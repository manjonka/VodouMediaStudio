/**
 * Client-only helper: shrink a (data-URL) image to a bounded size and re-encode
 * it as JPEG, so a stored character reference stays small. Generated portraits
 * can be ~1.8MB as PNG; at 640px JPEG they are an order of magnitude smaller,
 * which keeps the localStorage-backed library well under quota while staying
 * sharp enough to use as an identity reference.
 *
 * Returns the original data URL unchanged if downscaling isn't possible or
 * wouldn't help (so callers can use the result unconditionally).
 */
export async function downscaleDataUrl(
  dataUrl: string,
  maxSize = 640,
  quality = 0.85
): Promise<string> {
  if (typeof window === "undefined" || !dataUrl.startsWith("data:")) {
    return dataUrl;
  }
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return dataUrl;

    const scale = Math.min(1, maxSize / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;

    // JPEG has no alpha; paint white so transparent PNGs don't go black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(img, 0, 0, tw, th);

    const out = canvas.toDataURL("image/jpeg", quality);
    // Keep whichever is smaller (re-encoding a tiny image can grow it).
    return out && out.length < dataUrl.length ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}
