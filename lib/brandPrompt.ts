// Client-safe brand-kit helpers: a lightweight kit type and a prompt suffix
// that nudges image generation toward the saved palette and voice. No server
// imports here, so both client components and the hook can use it. The server's
// BrandKit (lib/brandStore) is a superset of this shape.

export interface BrandKitLite {
  name: string;
  colors: string[];
  fonts: string[];
  notes: string;
  logos: string[];
}

/** True when the kit has something worth applying to a prompt. */
export function hasBrand(kit: BrandKitLite | null | undefined): boolean {
  if (!kit) return false;
  return (
    kit.colors.length > 0 ||
    kit.notes.trim().length > 0 ||
    kit.name.trim().length > 0
  );
}

/** A prompt line clarifying that an attached reference is the brand logo. */
export const BRAND_LOGO_HINT =
  "\n\nOne attached reference image is the brand logo — treat it as a branding " +
  "and style cue (colors, mark, feel), not as the main subject of the shot.";

/**
 * Resolve the brand's logo image(s) to data URLs for use as generation
 * references. Logos are stored as relative /api/media/<id> URLs, which the
 * generation APIs can't fetch server-side, so we read them in the browser.
 * Defaults to just the first (primary) logo to avoid crowding out the other
 * references (character, world) against the small MAX_REFERENCES budget.
 */
export async function brandLogoRefs(
  kit: BrandKitLite | null | undefined,
  max = 1
): Promise<string[]> {
  if (!kit || kit.logos.length === 0) return [];
  const out: string[] = [];
  for (const url of kit.logos.slice(0, max)) {
    try {
      const blob = await (await fetch(url)).blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result as string);
        fr.onerror = () => reject(fr.error ?? new Error("logo read failed"));
        fr.readAsDataURL(blob);
      });
      out.push(dataUrl);
    } catch {
      /* skip a logo that can't be read */
    }
  }
  return out;
}

/**
 * A prompt suffix that steers generation on-brand. Empty when the kit carries
 * nothing usable, so callers can append it unconditionally.
 */
export function brandNudge(kit: BrandKitLite | null | undefined): string {
  if (!kit) return "";
  const parts: string[] = [];
  if (kit.colors.length > 0) {
    parts.push(`use the brand color palette ${kit.colors.join(", ")}`);
  }
  if (kit.notes.trim()) {
    parts.push(`brand voice and style: ${kit.notes.trim()}`);
  }
  if (parts.length === 0) return "";
  const who = kit.name.trim() ? ` for ${kit.name.trim()}` : "";
  return `\n\nKeep this on-brand${who} — ${parts.join("; ")}.`;
}
