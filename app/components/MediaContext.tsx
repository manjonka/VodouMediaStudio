"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { MediaMeta, MediaType } from "@/lib/mediaTypes";
import { migrateLegacyMedia } from "@/lib/mediaMigrate";

/** A media asset as the UI uses it (server metadata + stable URL). */
export type MediaItem = MediaMeta;

interface MediaContextValue {
  media: MediaItem[];
  /** Persist a generated asset (given as a data URL) and add it to the gallery. */
  addMedia: (
    dataUrl: string,
    meta: { type: MediaType; prompt: string }
  ) => Promise<MediaItem | null>;
  removeMedia: (id: string) => Promise<void>;
  /** Resolve a stored item to a data URL (for sending as an API reference). */
  getDataUrl: (id: string) => Promise<string | null>;
}

const MediaContext = createContext<MediaContextValue | null>(null);

export function MediaProvider({ children }: { children: ReactNode }) {
  const [media, setMedia] = useState<MediaItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    // Move any media left in the old IndexedDB store to the server first, then
    // load the (now complete) server library.
    (async () => {
      try {
        await migrateLegacyMedia();
      } catch (err) {
        console.warn("[media] legacy migration skipped", err);
      }
      try {
        const res = await fetch("/api/media");
        const data = res.ok ? await res.json() : { media: [] };
        if (!cancelled && Array.isArray(data?.media)) setMedia(data.media);
      } catch (err) {
        console.warn("[media] could not load library", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addMedia = useCallback(
    async (dataUrl: string, meta: { type: MediaType; prompt: string }) => {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, type: meta.type, prompt: meta.prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.media) {
        console.warn("[media] could not save", data?.error);
        return null;
      }
      const item = data.media as MediaItem;
      setMedia((prev) => [item, ...prev]);
      return item;
    },
    []
  );

  const removeMedia = useCallback(async (id: string) => {
    try {
      await fetch(`/api/media/${id}`, { method: "DELETE" });
    } catch (err) {
      console.warn("[media] could not delete", err);
    }
    setMedia((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const getDataUrl = useCallback(
    async (id: string): Promise<string | null> => {
      const item = media.find((m) => m.id === id);
      if (!item) return null;
      const blob = await (await fetch(item.url)).blob();
      return await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result as string);
        fr.onerror = () => reject(fr.error ?? new Error("Could not read media."));
        fr.readAsDataURL(blob);
      });
    },
    [media]
  );

  return (
    <MediaContext.Provider
      value={{ media, addMedia, removeMedia, getDataUrl }}
    >
      {children}
    </MediaContext.Provider>
  );
}

export function useMedia(): MediaContextValue {
  const ctx = useContext(MediaContext);
  if (!ctx) {
    throw new Error("useMedia must be used within a MediaProvider");
  }
  return ctx;
}
