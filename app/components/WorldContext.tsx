"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// localStorage key for the persisted world library. Bump the suffix if the
// shape changes incompatibly.
const STORAGE_KEY = "vodou.worlds.v1";

function loadStored(): World[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (w): w is World =>
        !!w &&
        typeof w === "object" &&
        typeof (w as World).id === "string" &&
        typeof (w as World).name === "string" &&
        typeof (w as World).imageUrl === "string"
    );
  } catch {
    return [];
  }
}

function saveStored(list: World[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn(
      "[worlds] could not save to localStorage; keeping this session only.",
      err
    );
  }
}

/**
 * A reusable world: a name, a generated 360° panorama (hosted image URL) and
 * the prompt it came from. Only the URLs are stored (not image bytes), so the
 * library stays tiny in localStorage. A saved world can be re-opened in the
 * viewer or used as a background in Cast in Scene.
 */
export interface World {
  id: string;
  name: string;
  imageUrl: string;
  thumbUrl?: string;
  prompt?: string;
  createdAt: number;
}

interface WorldContextValue {
  worlds: World[];
  addWorld: (input: {
    name: string;
    imageUrl: string;
    thumbUrl?: string;
    prompt?: string;
  }) => World;
  removeWorld: (id: string) => void;
}

const WorldContext = createContext<WorldContextValue | null>(null);

export function WorldProvider({ children }: { children: ReactNode }) {
  // Start empty for a matching server/first-client render, then load after
  // mount. Persistence lives in the mutators (not a mount effect) so the
  // initial empty state never clobbers stored data under StrictMode.
  const [worlds, setWorlds] = useState<World[]>([]);

  useEffect(() => {
    setWorlds(loadStored());
  }, []);

  const addWorld = useCallback(
    (input: {
      name: string;
      imageUrl: string;
      thumbUrl?: string;
      prompt?: string;
    }) => {
      const world: World = {
        id: crypto.randomUUID(),
        name: input.name,
        imageUrl: input.imageUrl,
        thumbUrl: input.thumbUrl,
        prompt: input.prompt,
        createdAt: Date.now(),
      };
      setWorlds((prev) => {
        const next = [world, ...prev];
        saveStored(next);
        return next;
      });
      return world;
    },
    []
  );

  const removeWorld = useCallback((id: string) => {
    setWorlds((prev) => {
      const next = prev.filter((w) => w.id !== id);
      saveStored(next);
      return next;
    });
  }, []);

  return (
    <WorldContext.Provider value={{ worlds, addWorld, removeWorld }}>
      {children}
    </WorldContext.Provider>
  );
}

export function useWorlds(): WorldContextValue {
  const ctx = useContext(WorldContext);
  if (!ctx) {
    throw new Error("useWorlds must be used within a WorldProvider");
  }
  return ctx;
}
