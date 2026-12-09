// Shared, dependency-free media types used by both the client (MediaContext,
// MediaGallery) and the server (mediaServer, /api/media routes). No fs or
// browser APIs here, so it is safe to import from either side.

export type MediaType = "image" | "video" | "audio";

/** Metadata the client needs to render and act on a stored media asset. */
export interface MediaMeta {
  id: string;
  type: MediaType;
  mimeType: string;
  prompt: string;
  createdAt: number;
  /** Stable URL the bytes are served from (e.g. /api/media/<id>). */
  url: string;
}
