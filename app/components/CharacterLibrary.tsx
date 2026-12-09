"use client";

import { useCharacters } from "./CharacterContext";

export default function CharacterLibrary() {
  const { characters, removeCharacter } = useCharacters();

  if (characters.length === 0) return null;

  return (
    <div className="char-library">
      <div className="landing-head">
        <h2 className="landing-section">Your characters</h2>
        <span className="char-count">{characters.length}</span>
      </div>
      <div className="char-grid">
        {characters.map((c) => (
          <div key={c.id} className="char-tile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.dataUrl} alt={c.name} className="char-tile-img" />
            <div className="char-tile-name">{c.name}</div>
            <button
              className="char-tile-remove"
              onClick={() => removeCharacter(c.id)}
              aria-label={`Remove ${c.name}`}
              title="Remove"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
