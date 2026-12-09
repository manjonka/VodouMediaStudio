"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  deleteMedia,
  getAllMedia,
  putMedia,
  type MediaType,
} from "@/lib/mediaStore";

/** A media asset exposed to the UI: a blob object URL plus its metadata. */
export interface MediaItem {
  id: string;
  type: MediaType;
  url: string;
  mimeType: string;
  prompt: string;
  createdAt: number;
}

interface MediaContextValue {
  media: MediaItem[];
  /** Persist a generated asset (given as a data URL) and add it to the gallery. */
  addMedia: (
    dataUrl: string,
    meta: { type: MediaType; prompt: string }
  ) => Promise<void>;
  removeMedia: (id: string) => Promise<void>;
  /** Resolve a stored item to a data URL (for sending as an API reference). */
  getDataUrl: (id: string) => Promise<string | null>;
}

const MediaContext = createContext<MediaContextValue | null>(null);

export function MediaProvider({ children }: { children: ReactNode }) {
  const [media, setMedia] = useState<MediaItem[]>([]);
  // Track object URLs so we can revoke them.
  const urls = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    getAllMedia()
      .then((records) => {
        if (cancelled) return;
        const items = records.map((r) => {
          const url = URL.createObjectURL(r.blob);
          urls.current.add(url);
          return {
            id: r.id,
            type: r.type,
            url,
            mimeType: r.mimeType,
            prompt: r.prompt,
            createdAt: r.createdAt,
          } satisfies MediaItem;
        });
        setMedia(items);
      })
      .catch((err) => console.warn("[media] could not load library", err));

    const live = urls.current;
    return () => {
      cancelled = true;
      live.forEach((u) => URL.revokeObjectURL(u));
      live.clear();
    };
  }, []);

  const addMedia = useCallback(
    async (dataUrl: string, meta: { type: MediaType; prompt: string }) => {
      const blob = await (await fetch(dataUrl)).blob();
      const record = {
        id: crypto.randomUUID(),
        type: meta.type,
        blob,
        mimeType: blob.type || "application/octet-stream",
        prompt: meta.prompt,
        createdAt: Date.now(),
      };
      try {
        await putMedia(record);
      } catch (err) {
        // Quota or private-mode failure: keep it in-memory for the session.
        console.warn("[media] could not persist; session only", err);
      }
      const url = URL.createObjectURL(blob);
      urls.current.add(url);
      setMedia((prev) => [
        {
          id: record.id,
          type: record.type,
          url,
          mimeType: record.mimeType,
          prompt: record.prompt,
          createdAt: record.createdAt,
        },
        ...prev,
      ]);
    },
    []
  );

  const removeMedia = useCallback(async (id: string) => {
    try {
      await deleteMedia(id);
    } catch (err) {
      console.warn("[media] could not delete from store", err);
    }
    setMedia((prev) => {
      const gone = prev.find((m) => m.id === id);
      if (gone) {
        URL.revokeObjectURL(gone.url);
        urls.current.delete(gone.url);
      }
      return prev.filter((m) => m.id !== id);
    });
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
