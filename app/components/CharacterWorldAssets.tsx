"use client";

import { useCharacters } from "./CharacterContext";
import { useWorlds, type World } from "./WorldContext";
import CharacterLibrary from "./CharacterLibrary";
import WorldLibrary from "./WorldLibrary";

/**
 * The "Character & World" asset view: both reusable libraries on one page.
 * Opening a world hands it back to the World tool's viewer; the create
 * shortcuts jump to the matching tool.
 */
export default function CharacterWorldAssets({
  onOpenWorld,
  onNewCharacter,
  onNewWorld,
}: {
  onOpenWorld: (world: World) => void;
  onNewCharacter: () => void;
  onNewWorld: () => void;
}) {
  const { characters } = useCharacters();
  const { worlds } = useWorlds();
  const empty = characters.length === 0 && worlds.length === 0;

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Character &amp; World</h1>
        <p className="subtitle">
          Your reusable characters and worlds. Reuse them across the tools —
          including Director Mode — to keep scenes consistent.
        </p>
      </header>

      {empty ? (
        <div className="dp-empty">
          <p className="ww-title">No characters or worlds yet</p>
          <p className="ww-sub">
            Create a character or a world to reuse across the studio.
          </p>
          <div className="cw-empty-actions">
            <button className="btn btn-primary" onClick={onNewCharacter}>
              Create Character
            </button>
            <button className="btn" onClick={onNewWorld}>
              Create World
            </button>
          </div>
        </div>
      ) : (
        <div className="cw-sections">
          <CharacterLibrary />
          <WorldLibrary onOpen={onOpenWorld} />
        </div>
      )}
    </div>
  );
}
