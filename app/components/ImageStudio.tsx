"use client";

import { useCallback, useMemo, useState } from "react";
import { useCharacters } from "./CharacterContext";
import { useMedia } from "./MediaContext";
import { useBrandKit } from "./useBrandKit";
import {
  brandNudge,
  hasBrand,
  brandLogoRefs,
  BRAND_LOGO_HINT,
} from "@/lib/brandPrompt";

interface StudioItem {
  id: string;
  dataUrl: string; // current (possibly edited) image
  prompt: string; // the original generation prompt
  history: string[]; // edit instructions applied, in order
}

type SaveFormat = "png" | "jpeg" | "webp";

// Order matches the Output panel: portrait → square → landscape.
const ASPECT_RATIOS = [
  "9:16",
  "2:3",
  "3:4",
  "4:5",
  "1:1",
  "5:4",
  "4:3",
  "3:2",
  "16:9",
  "21:9",
] as const;
const RESOLUTIONS = ["1K", "2K", "4K"] as const;

// A small proportional glyph for each aspect ratio, like the reference UI.
function ratioGlyphStyle(ratio: string): React.CSSProperties {
  const [w, h] = ratio.split(":").map(Number);
  const max = 18;
  const width = w >= h ? max : Math.round((w / h) * max);
  const height = h >= w ? max : Math.round((h / w) * max);
  return { width, height };
}

async function postJSON(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as { dataUrl: string; mimeType: string };
}

export default function ImageStudio() {
  const { characters } = useCharacters();
  const { addMedia, media, getDataUrl } = useMedia();
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [refIds, setRefIds] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<StudioItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editInstruction, setEditInstruction] = useState("");
  const [aspectRatio, setAspectRatio] = useState<string>("16:9");
  const [resolution, setResolution] = useState<string>("1K");
  const [useBrand, setUseBrand] = useState(false);
  const brand = useBrandKit();
  const brandAvailable = hasBrand(brand);
  const brandHasLogo = (brand?.logos.length ?? 0) > 0;

  const selected = useMemo(
    () => items.find((it) => it.id === selectedId) ?? null,
    [items, selectedId]
  );

  // Saved images in the Media library can be reused as reference images.
  const mediaImages = useMemo(
    () => media.filter((m) => m.type === "image"),
    [media]
  );

  // A reference image opened full-size for preview (separate from selecting it).
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewItem = useMemo(
    () => mediaImages.find((m) => m.id === previewId) ?? null,
    [mediaImages, previewId]
  );

  const toggleRef = useCallback((id: string) => {
    setRefIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleGenerate = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const character =
        characters.find((c) => c.id === selectedCharId) ?? null;
      // Resolve any Media-library references to data URLs (object URLs can't be
      // fetched server-side).
      const mediaRefs = (
        await Promise.all([...refIds].map((id) => getDataUrl(id)))
      ).filter((r): r is string => !!r);
      const references = [
        ...(character ? [character.dataUrl] : []),
        ...mediaRefs,
      ];
      // Nudge the model to honor the references it was given.
      let finalPrompt = trimmed;
      if (character) {
        finalPrompt += `\n\nFeature this exact character — keep their face, hair, and overall identity consistent with the reference image.`;
      }
      if (mediaRefs.length > 0) {
        finalPrompt += `\n\nUse the attached reference image${
          mediaRefs.length > 1 ? "s" : ""
        } as visual guidance for subject and style.`;
      }
      if (useBrand) {
        finalPrompt += brandNudge(brand);
        const logoRefs = await brandLogoRefs(brand);
        if (logoRefs.length > 0) {
          references.push(...logoRefs);
          finalPrompt += BRAND_LOGO_HINT;
        }
      }
      const data = await postJSON("/api/generate", {
        prompt: finalPrompt,
        aspectRatio,
        resolution,
        references,
      });
      const item: StudioItem = {
        id: crypto.randomUUID(),
        dataUrl: data.dataUrl,
        prompt: character ? `${trimmed}  ·  with ${character.name}` : trimmed,
        history: [],
      };
      setItems((prev) => [item, ...prev]);
      void addMedia(data.dataUrl, { type: "image", prompt: item.prompt });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGenerating(false);
    }
  }, [
    prompt,
    generating,
    aspectRatio,
    resolution,
    characters,
    selectedCharId,
    addMedia,
    refIds,
    getDataUrl,
    useBrand,
    brand,
  ]);

  const handleEdit = useCallback(async () => {
    const instruction = editInstruction.trim();
    if (!selected || !instruction || editing) return;
    setEditing(true);
    setError(null);
    try {
      const data = await postJSON("/api/edit", {
        dataUrl: selected.dataUrl,
        instruction,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === selected.id
            ? {
                ...it,
                dataUrl: data.dataUrl,
                history: [...it.history, instruction],
              }
            : it
        )
      );
      setEditInstruction("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setEditing(false);
    }
  }, [editInstruction, selected, editing]);

  const handleSave = useCallback(
    async (item: StudioItem, format: SaveFormat) => {
      try {
        const img = new Image();
        img.src = item.dataUrl;
        await img.decode();

        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas is not supported in this browser.");

        // JPEG has no alpha channel; paint a white background first.
        if (format === "jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);

        const mime = `image/${format}`;
        const quality = format === "png" ? undefined : 0.95;

        const blob: Blob | null = await new Promise((resolve) =>
          canvas.toBlob(resolve, mime, quality)
        );
        if (!blob) {
          throw new Error(`This browser cannot export ${format.toUpperCase()}.`);
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = format === "jpeg" ? "jpg" : format;
        a.download = `vodou-${item.id.slice(0, 8)}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    []
  );

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Image</h1>
        <p className="subtitle">
          Describe an image, generate it with Gemini, then click a thumbnail to
          refine or save it.
        </p>
      </header>

      <div className="composer">
        <textarea
          placeholder="e.g. A photorealistic portrait of an elderly fisherman at golden hour, 85mm lens, shallow depth of field"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") handleGenerate();
          }}
        />
        <div className="output">
          <p className="section-label">Aspect ratio</p>
          <div className="ratio-grid">
            {ASPECT_RATIOS.map((r) => (
              <button
                key={r}
                type="button"
                className={`ratio-btn${aspectRatio === r ? " selected" : ""}`}
                onClick={() => setAspectRatio(r)}
                aria-pressed={aspectRatio === r}
              >
                <span className="ratio-glyph" style={ratioGlyphStyle(r)} />
                <span className="ratio-label">{r}</span>
              </button>
            ))}
          </div>

          <p className="section-label">Resolution</p>
          <div className="res-grid">
            {RESOLUTIONS.map((res) => (
              <button
                key={res}
                type="button"
                className={`res-btn${resolution === res ? " selected" : ""}`}
                onClick={() => setResolution(res)}
                aria-pressed={resolution === res}
              >
                {res}
              </button>
            ))}
          </div>
          {resolution !== "1K" && (
            <p className="hint">
              {resolution} uses Gemini 3 Pro Image (higher quality, higher cost).
            </p>
          )}

          {characters.length > 0 && (
            <>
              <p className="section-label">Character</p>
              <div className="char-picker">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`char-chip${
                      selectedCharId === c.id ? " selected" : ""
                    }`}
                    onClick={() =>
                      setSelectedCharId((prev) => (prev === c.id ? null : c.id))
                    }
                    aria-pressed={selectedCharId === c.id}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.dataUrl} alt={c.name} />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
              <p className="hint">
                {selectedCharId
                  ? "Your generation will feature this character."
                  : "Pick a character to feature it in your generation."}
              </p>
            </>
          )}

          {mediaImages.length > 0 && (
            <>
              <p className="section-label">Reference images (from Media)</p>
              <div className="ref-grid">
                {mediaImages.map((m) => (
                  <div
                    key={m.id}
                    className={`ref-thumb${refIds.has(m.id) ? " selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="ref-select"
                      onClick={() => toggleRef(m.id)}
                      aria-pressed={refIds.has(m.id)}
                      title={m.prompt}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.prompt} />
                      {refIds.has(m.id) && (
                        <span className="ref-check">✓</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="ref-expand"
                      onClick={() => setPreviewId(m.id)}
                      title="View full size"
                      aria-label="View full size"
                    >
                      ⤢
                    </button>
                  </div>
                ))}
              </div>
              <p className="hint">
                {refIds.size > 0
                  ? `${refIds.size} reference image${
                      refIds.size > 1 ? "s" : ""
                    } will guide this generation.`
                  : "Pick saved images to guide the look of your generation."}
              </p>
            </>
          )}
          {brandAvailable && (
            <label className="dir-brand-toggle">
              <input
                type="checkbox"
                checked={useBrand}
                onChange={(e) => setUseBrand(e.target.checked)}
              />
              <span>
                Use brand kit{brand?.name ? ` (${brand.name})` : ""} — applies
                your palette, voice{brandHasLogo ? ", and logo" : ""}
              </span>
            </label>
          )}
        </div>

        <div className="row">
          <span className="hint">Tip: press ⌘/Ctrl + Enter to generate.</span>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
          >
            {generating && <span className="spinner" />}
            {generating ? "Generating…" : "Generate image"}
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {items.length === 0 ? (
        <p className="empty">No images yet — your generations will appear here.</p>
      ) : (
        <div className="grid">
          {items.map((item) => (
            <button
              key={item.id}
              className="thumb"
              onClick={() => {
                setSelectedId(item.id);
                setEditInstruction("");
                setError(null);
              }}
              title="Click to expand, edit, or save"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.dataUrl} alt={item.prompt} />
              <span className="caption">{item.prompt}</span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div
          className="backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <div className="lightbox">
            <button
              className="close"
              onClick={() => setSelectedId(null)}
              aria-label="Close"
            >
              ×
            </button>

            <div className="preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selected.dataUrl} alt={selected.prompt} />
            </div>

            <div className="lightbox-side">
              <div>
                <p className="section-label">Prompt</p>
                <p className="prompt-text">{selected.prompt}</p>
              </div>

              {selected.history.length > 0 && (
                <div>
                  <p className="section-label">Edits applied</p>
                  <ol className="history">
                    {selected.history.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="edit-box">
                <p className="section-label">Edit with an instruction</p>
                <textarea
                  placeholder="e.g. make it nighttime, add soft rain, warmer tones"
                  value={editInstruction}
                  onChange={(e) => setEditInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter")
                      handleEdit();
                  }}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleEdit}
                  disabled={editing || !editInstruction.trim()}
                >
                  {editing && <span className="spinner" />}
                  {editing ? "Applying…" : "Apply edit"}
                </button>
              </div>

              <div>
                <p className="section-label">Save as</p>
                <div className="save-row">
                  <button
                    className="btn"
                    onClick={() => handleSave(selected, "png")}
                  >
                    PNG
                  </button>
                  <button
                    className="btn"
                    onClick={() => handleSave(selected, "jpeg")}
                  >
                    JPG
                  </button>
                  <button
                    className="btn"
                    onClick={() => handleSave(selected, "webp")}
                  >
                    WEBP
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {previewItem && (
        <div
          className="backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewId(null);
          }}
        >
          <div className="media-lightbox">
            <button
              className="close"
              onClick={() => setPreviewId(null)}
              aria-label="Close"
            >
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewItem.url}
              alt={previewItem.prompt}
              className="media-lightbox-img"
            />
            <div className="media-lightbox-bar">
              <span className="media-lightbox-caption" title={previewItem.prompt}>
                {previewItem.prompt || "Untitled"}
              </span>
              <div className="media-actions">
                <button
                  className="media-link"
                  onClick={() => toggleRef(previewItem.id)}
                >
                  {refIds.has(previewItem.id)
                    ? "Deselect reference"
                    : "Use as reference"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
