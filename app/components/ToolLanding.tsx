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
}: {
  config: LandingConfig;
  onCreate?: () => void;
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
          <div key={t.title} className="tool-row">
            <div className="tool-thumb" aria-hidden />
            <div className="tool-meta">
              <div className="tool-row-title">
                {t.title}
                {t.pinned && (
                  <span className="pin" title="Pinned">
                    ●
                  </span>
                )}
              </div>
              <p className="tool-row-desc">{t.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
