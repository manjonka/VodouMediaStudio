"use client";

export interface SubTool {
  title: string;
  description: string;
  pinned?: boolean;
}

export interface LandingConfig {
  createLabel: string; // e.g. "Create World"
  sectionTitle: string; // e.g. "World tools"
  tools: SubTool[];
}

export default function ToolLanding({
  config,
  onCreate,
  onToolClick,
}: {
  config: LandingConfig;
  onCreate?: () => void;
  onToolClick?: (title: string) => void;
}) {
  return (
    <div className="page">
      <div className="landing-cards">
        <button
          type="button"
          className="landing-card primary"
          onClick={onCreate}
          disabled={!onCreate}
        >
          <span className="lc-plus">+</span>
          <span className="lc-title">{config.createLabel}</span>
        </button>
        <button type="button" className="landing-card" disabled>
          <span className="lc-title">Browse Library →</span>
        </button>
      </div>

      <div className="landing-head">
        <h2 className="landing-section">{config.sectionTitle}</h2>
        <span className="cs-badge">Coming soon</span>
      </div>

      <div className="tool-list">
        {config.tools.map((t) => (
          <button
            key={t.title}
            type="button"
            className="tool-row"
            onClick={() => onToolClick?.(t.title)}
            disabled={!onToolClick}
          >
            <span className="tool-thumb" aria-hidden />
            <span className="tool-meta">
              <span className="tool-row-title">
                {t.title}
                {t.pinned && (
                  <span className="pin" title="Pinned">
                    ●
                  </span>
                )}
              </span>
              <span className="tool-row-desc">{t.description}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
