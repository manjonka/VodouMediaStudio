"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// localStorage key for the persisted library. Bump the suffix if the shape
// changes incompatibly.
const STORAGE_KEY = "vodou.characters.v1";

function loadStored(): Character[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Keep only well-formed entries.
    return parsed.filter(
      (c): c is Character =>
        !!c &&
        typeof c === "object" &&
        typeof (c as Character).id === "string" &&
        typeof (c as Character).name === "string" &&
        typeof (c as Character).dataUrl === "string"
    );
  } catch {
    return [];
  }
}

function saveStored(list: Character[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    // Most likely the storage quota (base64 images are large). Keep the
    // in-memory library working and just warn.
    console.warn(
      "[characters] could not save to localStorage; keeping this session only.",
      err
    );
  }
}

/**
 * A reusable character: a name, an optional description, and a reference image
 * (data URL) whose likeness can be carried into later image generations.
 *
 * v1 is ephemeral — characters live only in React state for the browser
 * session (no database), matching the agreed v1 scope.
 */
export interface Character {
  id: string;
  name: string;
  description?: string;
  dataUrl: string;
  createdAt: number;
}

interface CharacterContextValue {
  characters: Character[];
  addCharacter: (input: {
    name: string;
    description?: string;
    dataUrl: string;
  }) => Character;
  removeCharacter: (id: string) => void;
}

const CharacterContext = createContext<CharacterContextValue | null>(null);

export function CharacterProvider({ children }: { children: ReactNode }) {
  // Start empty so server and first client render match (avoids a hydration
  // mismatch); load the persisted library right after mount. Persistence
  // happens in the mutators below (not a mount-timed effect), so the initial
  // empty state never clobbers stored data — even under React StrictMode's
  // double-invoked effects in development.
  const [characters, setCharacters] = useState<Character[]>([]);

  useEffect(() => {
    setCharacters(loadStored());
  }, []);

  const addCharacter = useCallback(
    (input: { name: string; description?: string; dataUrl: string }) => {
      const character: Character = {
        id: crypto.randomUUID(),
        name: input.name,
        description: input.description,
        dataUrl: input.dataUrl,
        createdAt: Date.now(),
      };
      setCharacters((prev) => {
        const next = [character, ...prev];
        saveStored(next);
        return next;
      });
      return character;
    },
    []
  );

  const removeCharacter = useCallback((id: string) => {
    setCharacters((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveStored(next);
      return next;
    });
  }, []);

  return (
    <CharacterContext.Provider
      value={{ characters, addCharacter, removeCharacter }}
    >
      {children}
    </CharacterContext.Provider>
  );
}

export function useCharacters(): CharacterContextValue {
  const ctx = useContext(CharacterContext);
  if (!ctx) {
    throw new Error("useCharacters must be used within a CharacterProvider");
  }
  return ctx;
}
