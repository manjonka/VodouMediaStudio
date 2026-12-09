"use client";

import { useRef, useState } from "react";

type Mode = "describe" | "image";

export default function CreateWorldModal({
  onClose,
  onGenerate,
}: {
  onClose: () => void;
  onGenerate: (prompt: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("describe");
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Local-only preview: object URLs never leave the browser (no backend yet).
  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const room = 4 - images.length;
    if (room <= 0) return;
    const urls = Array.from(files)
      .slice(0, room)
      .map((f) => URL.createObjectURL(f));
    setImages((prev) => [...prev, ...urls].slice(0, 4));
  };

  return (
    <div
      className="backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-head">
          <button className="modal-icon-btn" onClick={onClose} aria-label="Back">
            ‹
          </button>
          <span className="modal-title">
            {mode === "describe" ? "Describe your world" : "Create from image"}
          </span>
          <button className="modal-icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab${mode === "describe" ? " active" : ""}`}
            onClick={() => setMode("describe")}
          >
            Describe
          </button>
          <button
            className={`modal-tab${mode === "image" ? " active" : ""}`}
            onClick={() => setMode("image")}
          >
            From image
          </button>
        </div>

        {mode === "describe" ? (
          <div className="modal-panel">
            <textarea
              className="modal-textarea"
              placeholder="e.g. A magical forest with glowing trees and floating islands…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <div className="modal-tools">
              <button className="modal-tool" disabled>
                Prompt samples
              </button>
              <button className="modal-tool" disabled>
                Image to prompt
              </button>
              <button
                className="modal-tool"
                onClick={() => setPrompt("")}
                title="Clear"
                aria-label="Clear"
              >
                Clear
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-panel">
            <div
              className="dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
            >
              {images.length === 0 ? (
                <>
                  <div className="dz-art" aria-hidden>
                    ⬒ → ◰
                  </div>
                  <p className="dz-title">Add images (up to 4)</p>
                  <p className="dz-sub">Drag and drop to upload</p>
                </>
              ) : (
                <div className="dz-thumbs">
                  {images.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={src} alt={`Upload ${i + 1}`} />
                  ))}
                </div>
              )}
              <div className="dz-actions">
                <button
                  className="btn"
                  onClick={() => inputRef.current?.click()}
                >
                  Upload image
                </button>
                <button className="btn" disabled>
                  Image history
                </button>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>
          </div>
        )}

        <p className="modal-note">
          ⓘ Generates a 360° equirectangular panorama you can use as a world
          backdrop.
        </p>

        <div className="modal-cta">
          <button
            className="cta cta-primary"
            disabled={mode !== "describe" || !prompt.trim()}
            onClick={() => {
              const p = prompt.trim();
              if (p) onGenerate(p);
            }}
          >
            <span className="cta-main">Create 360° World</span>
            <span className="cta-sub">
              {mode === "describe"
                ? "Equirectangular panorama · ~15–60 s"
                : "Switch to Describe to generate"}
            </span>
          </button>
          <button
            className="cta cta-ghost"
            disabled
            title="Fully navigable 3D worlds need a dedicated 3D provider — coming soon."
          >
            <span className="cta-main">Create 3D World</span>
            <span className="cta-sub">Coming soon</span>
          </button>
        </div>
      </div>
    </div>
  );
}
