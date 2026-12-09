"use client";

import { useState } from "react";
import type { SubTool } from "./ToolLanding";

const GRADIENTS = [
  "linear-gradient(135deg,#5e3a2f,#8c6d4b)",
  "linear-gradient(135deg,#2f4b5e,#4b8c8c)",
  "linear-gradient(135deg,#3a2f5e,#6d4b8c)",
];

const listIcon = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
    <rect x="3" y="5" width="18" height="3" rx="1" />
    <rect x="3" y="10.5" width="18" height="3" rx="1" />
    <rect x="3" y="16" width="18" height="3" rx="1" />
  </svg>
);

const gridIcon = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
    <rect x="3" y="3" width="8" height="8" rx="1.5" />
    <rect x="13" y="3" width="8" height="8" rx="1.5" />
    <rect x="3" y="13" width="8" height="8" rx="1.5" />
    <rect x="13" y="13" width="8" height="8" rx="1.5" />
  </svg>
);

export default function WorldPanel({
  tools,
  onCreate,
  onToolClick,
}: {
  tools: SubTool[];
  onCreate: () => void;
  onToolClick: (title: string) => void;
}) {
  const [view, setView] = useState<"list" | "grid">("list");

  return (
    <aside className="secondary-panel">
      <div className="sp-scroll">
        <div className="landing-cards">
          <button
            type="button"
            className="landing-card primary"
            onClick={onCreate}
          >
            <span className="lc-plus">+</span>
            <span className="lc-title">Create World</span>
          </button>
          <button type="button" className="landing-card" disabled>
            <span className="lc-title">Browse Library →</span>
          </button>
        </div>

        <div className="sp-head">
          <h2 className="landing-section">World tools</h2>
          <div className="view-toggle">
            <button
              type="button"
              className={`view-btn${view === "list" ? " selected" : ""}`}
              onClick={() => setView("list")}
              aria-pressed={view === "list"}
              aria-label="List view"
            >
              {listIcon}
            </button>
            <button
              type="button"
              className={`view-btn${view === "grid" ? " selected" : ""}`}
              onClick={() => setView("grid")}
              aria-pressed={view === "grid"}
              aria-label="Grid view"
            >
              {gridIcon}
            </button>
          </div>
        </div>

        {view === "list" ? (
          <div className="tool-list">
            {tools.map((t, i) => (
              <button
                key={t.title}
                type="button"
                className="tool-row"
                onClick={() => onToolClick(t.title)}
              >
                <span
                  className="tool-thumb"
                  style={{ background: GRADIENTS[i % GRADIENTS.length] }}
                  aria-hidden
                />
                <span className="tool-meta">
                  <span className="tool-row-title">{t.title}</span>
                  <span className="tool-row-desc">{t.description}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="tool-grid-view">
            {tools.map((t, i) => (
              <button
                key={t.title}
                type="button"
                className="tool-grid-tile"
                onClick={() => onToolClick(t.title)}
              >
                <span
                  className="tool-grid-thumb"
                  style={{ background: GRADIENTS[i % GRADIENTS.length] }}
                  aria-hidden
                />
                <span className="tool-row-title">{t.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sp-footer">
        <button type="button" className="sp-mode" disabled>
          <span className="sp-mode-icon">✦</span>
          Chat
          <span className="sp-new">NEW</span>
        </button>
        <button type="button" className="sp-mode active">
          <span className="sp-mode-icon">⧉</span>
          Tools
        </button>
      </div>
    </aside>
  );
}
