"use client";

import { useRef, useState } from "react";
import { useCharacters } from "./CharacterContext";
import { useBrandKit } from "./useBrandKit";
import { brandNudge, hasBrand } from "@/lib/brandPrompt";
import { downscaleDataUrl } from "@/lib/downscale";

type Mode = "menu" | "describe" | "image" | "build";

const CHOICES: { key: Mode; label: string; gradient: string }[] = [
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
  build: "Build your character",
};

// Attribute options for the Build flow (single-select each).
const LOOK_VIBE = [
  "Photorealistic",
  "Cinematic",
  "Editorial",
  "Fantasy",
  "Stylized 3D",
];
const GENDER = ["Female", "Male", "Androgynous"];
const ETHNICITY = [
  "Any",
  "African",
  "East Asian",
  "South Asian",
  "Hispanic / Latino",
  "Middle Eastern",
  "White / European",
  "Mixed",
];
const AGE_RANGE = ["Child", "Teen", "20s", "30s", "40s", "50s", "60+"];

/** Compose a reference-portrait prompt from the selected Build attributes. */
function buildPrompt(opts: {
  lookVibe: string;
  gender: string;
  ethnicity: string;
  ageRange: string;
  details: string;
}): string {
  const g = opts.gender.toLowerCase();
  const eth = opts.ethnicity !== "Any" ? `${opts.ethnicity} ` : "";
  let subject: string;
  if (opts.ageRange === "Child") subject = `${eth}${g} child`;
  else if (opts.ageRange === "Teen") subject = `${eth}${g} teenager`;
  else subject = `${eth}${g} adult in their ${opts.ageRange}`;

  let prompt = `Full-body character reference portrait of a ${subject}, ${opts.lookVibe.toLowerCase()} look`;
  if (opts.details.trim()) prompt += `. ${opts.details.trim()}`;
  prompt += `. Single subject, front-facing, neutral studio background, soft even lighting, sharp focus.`;
  return prompt;
}

export default function CreateCharacterModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const { addCharacter } = useCharacters();
  const brand = useBrandKit();
  const brandAvailable = hasBrand(brand);
  const [mode, setMode] = useState<Mode>("menu");
  const [useBrand, setUseBrand] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Build-flow attribute selections.
  const [lookVibe, setLookVibe] = useState(LOOK_VIBE[0]);
  const [gender, setGender] = useState(GENDER[0]);
  const [ethnicity, setEthnicity] = useState(ETHNICITY[0]);
  const [ageRange, setAgeRange] = useState("30s");

  const goMenu = () => {
    setMode("menu");
    setError(null);
  };

  /** Generate a reference image from a prompt and save it as a character. */
  const generateCharacter = async (prompt: string, description?: string) => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    setError(null);
    try {
      const finalPrompt = useBrand ? prompt + brandNudge(brand) : prompt;
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          aspectRatio: "2:3",
          resolution: "1K",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      const dataUrl = await downscaleDataUrl(data.dataUrl);
      addCharacter({ name: n, description, dataUrl });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = () => {
    const d = description.trim();
    if (!d) return;
    const prompt = `Full-body character reference portrait of ${d}. Single subject, front-facing, neutral studio background, soft even lighting, photorealistic, sharp focus.`;
    void generateCharacter(prompt, d);
  };

  const handleBuild = () => {
    const prompt = buildPrompt({
      lookVibe,
      gender,
      ethnicity,
      ageRange,
      details: description,
    });
    void generateCharacter(prompt, prompt);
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

  const handleSaveUpload = async () => {
    const n = name.trim();
    if (!n || !uploadUrl || busy) return;
    setBusy(true);
    try {
      const dataUrl = await downscaleDataUrl(uploadUrl);
      addCharacter({ name: n, dataUrl });
      onClose();
    } finally {
      setBusy(false);
    }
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
                onClick={() => setMode(c.key)}
              >
                <span
                  className="char-thumb"
                  style={{ background: c.gradient }}
                  aria-hidden
                />
                <span className="char-label">{c.label}</span>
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
            {brandAvailable && (
              <label className="dir-brand-toggle">
                <input
                  type="checkbox"
                  checked={useBrand}
                  onChange={(e) => setUseBrand(e.target.checked)}
                />
                <span>
                  Use brand kit{brand?.name ? ` (${brand.name})` : ""} — applies
                  your palette and voice
                </span>
              </label>
            )}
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
                disabled={busy || !name.trim() || !uploadUrl}
              >
                {busy && <span className="spinner" />}
                {busy ? "Saving…" : "Save character"}
              </button>
            </div>
          </div>
        )}

        {mode === "build" && (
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

            <AttrGroup
              label="Look vibe"
              options={LOOK_VIBE}
              value={lookVibe}
              onChange={setLookVibe}
            />
            <AttrGroup
              label="Gender"
              options={GENDER}
              value={gender}
              onChange={setGender}
            />
            <AttrGroup
              label="Ethnicity"
              options={ETHNICITY}
              value={ethnicity}
              onChange={setEthnicity}
            />
            <AttrGroup
              label="Age range"
              options={AGE_RANGE}
              value={ageRange}
              onChange={setAgeRange}
            />

            <label className="char-field">
              <span className="section-label">Extra details (optional)</span>
              <textarea
                className="modal-textarea"
                placeholder="e.g. freckles, a scar over one eyebrow, wearing a wool coat"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            {brandAvailable && (
              <label className="dir-brand-toggle">
                <input
                  type="checkbox"
                  checked={useBrand}
                  onChange={(e) => setUseBrand(e.target.checked)}
                />
                <span>
                  Use brand kit{brand?.name ? ` (${brand.name})` : ""} — applies
                  your palette and voice
                </span>
              </label>
            )}
            {error && <div className="error">{error}</div>}
            <div className="char-actions">
              <button
                className="btn btn-primary"
                onClick={handleBuild}
                disabled={busy || !name.trim()}
              >
                {busy && <span className="spinner" />}
                {busy ? "Generating…" : "Generate character"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AttrGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="char-field">
      <span className="section-label">{label}</span>
      <div className="attr-chips">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            className={`attr-chip${value === o ? " selected" : ""}`}
            onClick={() => onChange(o)}
            aria-pressed={value === o}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
