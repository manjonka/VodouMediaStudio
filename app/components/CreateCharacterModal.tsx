"use client";

const CHOICES = [
  {
    key: "image",
    label: "Start from an image",
    gradient: "linear-gradient(135deg,#2b3550,#45618c)",
  },
  {
    key: "describe",
    label: "Describe your character",
    gradient: "linear-gradient(135deg,#3a2f5e,#8c5cff)",
  },
  {
    key: "build",
    label: "Build your character",
    gradient: "linear-gradient(135deg,#5e2f3f,#c05c7a)",
  },
];

export default function CreateCharacterModal({
  onClose,
}: {
  onClose: () => void;
}) {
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
          <h2 className="choose-title">Create a character</h2>
          <p className="choose-sub">
            Make a reusable character you can bring into future images and
            videos.
          </p>
        </div>

        <div className="char-choices">
          {CHOICES.map((c) => (
            <div key={c.key} className="char-card">
              <span
                className="char-thumb"
                style={{ background: c.gradient }}
                aria-hidden
              />
              <span className="char-label">{c.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
