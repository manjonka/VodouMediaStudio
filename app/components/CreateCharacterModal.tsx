"use client";

import { useRef, useState } from "react";
import { useCharacters } from "./CharacterContext";

type Mode = "menu" | "describe" | "image";

const CHOICES: { key: Mode | "build"; label: string; gradient: string }[] = [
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

const TITLES: Record<Mode, string> = {
  menu: "Create a character",
  describe: "Describe your character",
  image: "Start from an image",
};

export default function CreateCharacterModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const { addCharacter } = useCharacters();
  const [mode, setMode] = useState<Mode>("menu");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const goMenu = () => {
    setMode("menu");
    setError(null);
  };

  const handleGenerate = async () => {
    const n = name.trim();
    const d = description.trim();
    if (!n || !d || busy) return;
    setBusy(true);
    setError(null);
    try {
      const prompt = `Full-body character reference portrait of ${d}. Single subject, front-facing, neutral studio background, soft even lighting, photorealistic, sharp focus.`;
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspectRatio: "2:3", resolution: "1K" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      addCharacter({ name: n, description: d, dataUrl: data.dataUrl });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () =>
      setUploadUrl(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsDataURL(file);
  };

  const handleSaveUpload = () => {
    const n = name.trim();
    if (!n || !uploadUrl) return;
    addCharacter({ name: n, dataUrl: uploadUrl });
    onClose();
  };

  return (
    <div
      className="backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal modal-wide">
        {mode !== "menu" && (
          <button
            className="modal-back-abs"
            onClick={goMenu}
            aria-label="Back"
          >
            ‹
          </button>
        )}
        <button className="modal-close-abs" onClick={onClose} aria-label="Close">
          ×
        </button>

        <div className="choose-head">
          <h2 className="choose-title">{TITLES[mode]}</h2>
          {mode === "menu" && (
            <p className="choose-sub">
              Make a reusable character you can bring into future images and
              videos.
            </p>
          )}
        </div>

        {mode === "menu" && (
          <div className="char-choices">
            {CHOICES.map((c) => (
              <button
                key={c.key}
                type="button"
                className="char-card"
                disabled={c.key === "build"}
                onClick={() => {
                  if (c.key === "describe" || c.key === "image") setMode(c.key);
                }}
              >
                <span
                  className="char-thumb"
                  style={{ background: c.gradient }}
                  aria-hidden
                />
                <span className="char-label">{c.label}</span>
                {c.key === "build" && (
                  <span className="cs-badge">Coming soon</span>
                )}
              </button>
            ))}
          </div>
        )}

        {mode === "describe" && (
          <div className="char-form">
            <label className="char-field">
              <span className="section-label">Name</span>
              <input
                className="char-input"
                placeholder="e.g. Mara the ranger"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="char-field">
              <span className="section-label">Describe your character</span>
              <textarea
                className="modal-textarea"
                placeholder="e.g. a weathered woman in her 40s, short silver hair, green canvas jacket, calm determined expression"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            {error && <div className="error">{error}</div>}
            <div className="char-actions">
              <button
                className="btn btn-primary"
                onClick={handleGenerate}
                disabled={busy || !name.trim() || !description.trim()}
              >
                {busy && <span className="spinner" />}
                {busy ? "Generating…" : "Generate character"}
              </button>
            </div>
          </div>
        )}

        {mode === "image" && (
          <div className="char-form">
            <label className="char-field">
              <span className="section-label">Name</span>
              <input
                className="char-input"
                placeholder="e.g. Mara the ranger"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            {uploadUrl ? (
              <div className="char-upload-preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={uploadUrl} alt="Character reference" />
                <button
                  className="btn"
                  onClick={() => {
                    setUploadUrl(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  Choose a different image
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="dropzone"
                onClick={() => fileRef.current?.click()}
              >
                <span className="dz-title">Upload a reference image</span>
                <span className="dz-sub">PNG, JPG or WEBP</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            {error && <div className="error">{error}</div>}
            <div className="char-actions">
              <button
                className="btn btn-primary"
                onClick={handleSaveUpload}
                disabled={!name.trim() || !uploadUrl}
              >
                Save character
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
