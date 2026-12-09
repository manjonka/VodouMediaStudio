"use client";

import { useRef, useState } from "react";
import { useCharacters } from "./CharacterContext";
import { useWorlds } from "./WorldContext";
import { useMedia } from "./MediaContext";

/**
 * Cast in Scene: place a saved character into a scene. Sends the character's
 * reference image plus a background (a saved world, or an uploaded image) and a
 * scene description to the image API so the output features that character in
 * the scene, with their likeness preserved.
 */
export default function CastInScene() {
  const { characters } = useCharacters();
  const { worlds } = useWorlds();
  const { addMedia } = useMedia();
  const [charId, setCharId] = useState<string | null>(null);
  const [worldId, setWorldId] = useState<string | null>(null);
  const [scene, setScene] = useState("");
  const [bgUrl, setBgUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const character = characters.find((c) => c.id === charId) ?? null;
  const world = worlds.find((w) => w.id === worldId) ?? null;
  // A selected world takes precedence over an uploaded background.
  const background = world?.imageUrl ?? bgUrl;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () =>
      setBgUrl(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    const desc = scene.trim();
    if (!character || !desc || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const references = [character.dataUrl];
      let prompt: string;
      if (background) {
        references.push(background);
        prompt = `Place the person from the first reference image into the scene shown in the second reference image. ${desc}. Keep the person's face, hair, and identity consistent with the first reference. Blend them in naturally with matching lighting, perspective, scale, and shadows. Photorealistic.`;
      } else {
        prompt = `Place the person from the reference image into this scene: ${desc}. Keep the person's face, hair, and identity consistent. Natural lighting, perspective, scale, and shadows. Photorealistic.`;
      }
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          aspectRatio: "16:9",
          resolution: "1K",
          references,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      setResult(data.dataUrl);
      void addMedia(data.dataUrl, {
        type: "image",
        prompt: `${character.name}${world ? ` in ${world.name}` : ""} · ${desc}`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Cast in Scene</h1>
        <p className="subtitle">
          Place a saved character into a scene — described in text, and
          optionally inside a saved world or an uploaded background.
        </p>
      </header>

      {characters.length === 0 ? (
        <p className="empty">
          No characters yet — create one in the Character tool first, then cast
          it into a scene here.
        </p>
      ) : (
        <div className="composer">
          <p className="section-label">Character</p>
          <div className="char-picker">
            {characters.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`char-chip${charId === c.id ? " selected" : ""}`}
                onClick={() =>
                  setCharId((prev) => (prev === c.id ? null : c.id))
                }
                aria-pressed={charId === c.id}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.dataUrl} alt={c.name} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>

          <p className="section-label">Scene</p>
          <textarea
            placeholder="e.g. standing at the edge of a neon-lit Tokyo street at night, rain-slicked pavement, shallow depth of field"
            value={scene}
            onChange={(e) => setScene(e.target.value)}
          />

          {worlds.length > 0 && (
            <>
              <p className="section-label">Place into a saved world (optional)</p>
              <div className="char-picker">
                {worlds.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`char-chip${worldId === w.id ? " selected" : ""}`}
                    onClick={() =>
                      setWorldId((prev) => (prev === w.id ? null : w.id))
                    }
                    aria-pressed={worldId === w.id}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={w.thumbUrl || w.imageUrl} alt={w.name} />
                    <span>{w.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="section-label">
            {world ? "Background image (using selected world)" : "Or upload a background image (optional)"}
          </p>
          {world ? (
            <p className="hint">
              Using “{world.name}” as the background. Deselect it above to upload
              your own instead.
            </p>
          ) : bgUrl ? (
            <div className="cast-bg-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={bgUrl} alt="Background reference" />
              <button
                className="btn"
                onClick={() => {
                  setBgUrl(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                Remove background
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="dropzone"
              onClick={() => fileRef.current?.click()}
            >
              <span className="dz-title">Add a background image</span>
              <span className="dz-sub">
                Optional — the character is placed into it
              </span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          <div className="row">
            <span className="hint">
              {!character
                ? "Pick a character to cast."
                : world
                  ? `Casting ${character.name} into “${world.name}”.`
                  : `Casting ${character.name} into your scene.`}
            </span>
            <button
              className="btn btn-primary"
              onClick={handleGenerate}
              disabled={busy || !character || !scene.trim()}
            >
              {busy && <span className="spinner" />}
              {busy ? "Casting…" : "Cast in scene"}
            </button>
          </div>
        </div>
      )}

      {error && <div className="error">{error}</div>}

      {result && (
        <div className="cast-result">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result} alt="Cast scene" />
          <a className="btn" href={result} download="vodou-cast-scene.png">
            Download PNG
          </a>
        </div>
      )}
    </div>
  );
}
