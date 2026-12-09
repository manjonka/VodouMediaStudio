"use client";

const CHIPS = [
  "Create an anime short film",
  "Create a world cup ad",
  "Create a Viking film trailer",
];

export default function DirectorMode() {
  return (
    <div className="director">
      <div className="director-hero">
        <h1 className="director-title">Vibe Direct Your Next Video</h1>
        <p className="director-sub">Create videos by chatting with AI.</p>

        <div className="director-box">
          <textarea
            placeholder="Turn my storyboard into a cinematic trailer…"
            disabled
          />
          <div className="director-box-row">
            <span className="hint">Director Mode is coming soon.</span>
            <button className="btn btn-primary" disabled>
              Direct
            </button>
          </div>
        </div>

        <div className="director-chips">
          {CHIPS.map((c) => (
            <span key={c} className="chip">
              {c} ↝
            </span>
          ))}
        </div>

        <span className="cs-badge">Coming soon</span>
      </div>
    </div>
  );
}
