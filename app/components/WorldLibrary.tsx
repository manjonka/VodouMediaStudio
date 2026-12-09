"use client";

import { useWorlds, type World } from "./WorldContext";

export default function WorldLibrary({
  onOpen,
}: {
  onOpen: (world: World) => void;
}) {
  const { worlds, removeWorld } = useWorlds();

  if (worlds.length === 0) return null;

  return (
    <div className="world-library">
      <div className="landing-head">
        <h2 className="landing-section">Your worlds</h2>
        <span className="char-count">{worlds.length}</span>
      </div>
      <div className="world-grid">
        {worlds.map((w) => (
          <div key={w.id} className="world-tile">
            <button
              type="button"
              className="world-tile-open"
              onClick={() => onOpen(w)}
              title="Open in viewer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={w.thumbUrl || w.imageUrl}
                alt={w.name}
                className="world-tile-img"
              />
            </button>
            <div className="world-tile-name">{w.name}</div>
            <button
              className="char-tile-remove"
              onClick={() => removeWorld(w.id)}
              aria-label={`Remove ${w.name}`}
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
