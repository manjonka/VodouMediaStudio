"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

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
  const [characters, setCharacters] = useState<Character[]>([]);

  const addCharacter = useCallback(
    (input: { name: string; description?: string; dataUrl: string }) => {
      const character: Character = {
        id: crypto.randomUUID(),
        name: input.name,
        description: input.description,
        dataUrl: input.dataUrl,
        createdAt: Date.now(),
      };
      setCharacters((prev) => [character, ...prev]);
      return character;
    },
    []
  );

  const removeCharacter = useCallback((id: string) => {
    setCharacters((prev) => prev.filter((c) => c.id !== id));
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
