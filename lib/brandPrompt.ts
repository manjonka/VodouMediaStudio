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
