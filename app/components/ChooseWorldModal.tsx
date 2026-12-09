"use client";

import { useState } from "react";

const WORLDS = [
  "Mountain Lake at Sunset",
  "Grand Pastel Hotel Lobby",
  "Whimsical Candy Land Dreamscape",
  "Grand Cathedral and Formal Gardens",
  "Santorini Island Coastal Village",
  "Enchanted Forest Treehouse Library",
  "Infinite Staircases and Arched Structures",
  "Autumn Japanese Garden Sanctuary",
  "Hilly Village with Vineyard",
  "Ancient Temples in Verdant Mountains",
  "Traditional Japanese Interior with Garden View",
  "Minimalist Bedroom and Walk-in Wardrobe",
  "Futuristic Spaceship Interior Command Center",
  "Abandoned Train Station Overgrown",
  "Charming Garden Path Cottage",
  "Floating Venetian Cityscape at Sunset",
];

const GRADIENTS = [
  "linear-gradient(135deg,#3a2f5e,#6d4b8c)",
  "linear-gradient(135deg,#1f4b4b,#2f8c7a)",
  "linear-gradient(135deg,#5e3a2f,#8c6d4b)",
  "linear-gradient(135deg,#2f3a5e,#4b6d8c)",
  "linear-gradient(135deg,#4b2f5e,#8c4b7a)",
  "linear-gradient(135deg,#2f5e3a,#4b8c5a)",
];

export default function ChooseWorldModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"my" | "openart">("openart");

  return (
    <div
      className="backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal modal-wide">
        <button
          className="modal-close-abs"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>

        <div className="choose-head">
          <h2 className="choose-title">Choose a World</h2>
          <p className="choose-sub">
            Pick a world below. We&apos;ll open 3D World Cam with it.
          </p>
          <div className="modal-tabs center">
            <button
              className={`modal-tab${tab === "my" ? " active" : ""}`}
              onClick={() => setTab("my")}
            >
              My World
            </button>
            <button
              className={`modal-tab${tab === "openart" ? " active" : ""}`}
              onClick={() => setTab("openart")}
            >
              OpenArt World
            </button>
          </div>
        </div>

        {tab === "my" ? (
          <p className="empty">No worlds yet — create one to see it here.</p>
        ) : (
          <div className="world-grid">
            {WORLDS.map((w, i) => (
              <div key={w} className="world-card">
                <span
                  className="world-thumb"
                  style={{ background: GRADIENTS[i % GRADIENTS.length] }}
                  aria-hidden
                />
                <span className="world-name">{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
