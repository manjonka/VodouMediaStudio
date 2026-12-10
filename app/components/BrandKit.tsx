"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMedia } from "./MediaContext";

/**
 * Brand kit editor: one place for the brand name, logos, color palette, fonts,
 * and voice/notes. Persists to /api/brand; logos are uploaded through the Media
 * library so they get stable URLs. Tools can later read this to stay on-brand.
 */
export default function BrandKit() {
  const { addMedia } = useMedia();

  const [name, setName] = useState("");
  const [colors, setColors] = useState<string[]>([]);
  const [fonts, setFonts] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [logos, setLogos] = useState<string[]>([]);

  const [draftColor, setDraftColor] = useState("#6c5ce7");
  const [draftFont, setDraftFont] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Load the saved kit on mount.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/brand");
        const b = res.ok ? (await res.json())?.brand : null;
        if (b) {
          setName(b.name ?? "");
          setColors(Array.isArray(b.colors) ? b.colors : []);
          setFonts(Array.isArray(b.fonts) ? b.fonts : []);
          setNotes(b.notes ?? "");
          setLogos(Array.isArray(b.logos) ? b.logos : []);
        }
      } catch {
        /* best effort */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Any edit clears the "saved" confirmation (it won't re-fire after a save,
  // since saving doesn't change these fields).
  useEffect(() => {
    if (!loading) setSaved(false);
  }, [name, colors, fonts, notes, logos, loading]);

  const save = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, colors, fonts, notes, logos }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.error || "Save failed.");
      }
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [name, colors, fonts, notes, logos]);

  const addColor = () => {
    const c = draftColor.trim();
    if (c && !colors.includes(c)) setColors((p) => [...p, c]);
  };
  const addFont = () => {
    const f = draftFont.trim();
    if (f && !fonts.includes(f)) {
      setFonts((p) => [...p, f]);
      setDraftFont("");
    }
  };

  const onFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setUploading(true);
      setError(null);
      try {
        for (const file of Array.from(files)) {
          if (!file.type.startsWith("image/")) continue;
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result as string);
            fr.onerror = () => reject(fr.error ?? new Error("Could not read file."));
            fr.readAsDataURL(file);
          });
          const item = await addMedia(dataUrl, {
            type: "image",
            prompt: `🏷️ ${name || "Brand"} logo`,
          });
          if (item?.url) setLogos((p) => [...p, item.url]);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [addMedia, name]
  );

  if (loading) {
    return (
      <div className="page">
        <div className="dp-empty">
          <span className="spinner spinner-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Brand kit</h1>
        <p className="subtitle">
          Logos, colors, fonts, and voice for on-brand output across the studio.
        </p>
      </header>

      <div className="brand-savebar">
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving && <span className="spinner" />}
          {saving ? "Saving…" : "Save brand kit"}
        </button>
        {saved && <span className="brand-saved">✓ Saved</span>}
        {error && <span className="error brand-inline-error">{error}</span>}
      </div>

      <section className="brand-section">
        <span className="section-label">Brand name</span>
        <input
          className="brand-input"
          placeholder="e.g. Sunrise Coffee Co."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </section>

      <section className="brand-section">
        <span className="section-label">Logos</span>
        <div className="brand-logos">
          {logos.map((url) => (
            <div key={url} className="brand-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="Brand logo" />
              <button
                type="button"
                className="brand-chip-x"
                aria-label="Remove logo"
                onClick={() => setLogos((p) => p.filter((u) => u !== url))}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="brand-logo brand-logo-add"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <span className="spinner" /> : <span>+ Upload</span>}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => onFiles(e.target.files)}
          />
        </div>
      </section>

      <section className="brand-section">
        <span className="section-label">Colors</span>
        <div className="brand-swatches">
          {colors.map((c) => (
            <div key={c} className="brand-swatch" title={c}>
              <span className="brand-swatch-chip" style={{ background: c }} />
              <span className="brand-swatch-hex">{c}</span>
              <button
                type="button"
                className="brand-chip-x"
                aria-label={`Remove ${c}`}
                onClick={() => setColors((p) => p.filter((x) => x !== c))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="brand-add-row">
          <input
            type="color"
            className="brand-color-input"
            value={draftColor}
            onChange={(e) => setDraftColor(e.target.value)}
            aria-label="Pick a color"
          />
          <input
            className="brand-input brand-input-sm"
            value={draftColor}
            onChange={(e) => setDraftColor(e.target.value)}
            aria-label="Hex color"
          />
          <button className="btn" type="button" onClick={addColor}>
            Add color
          </button>
        </div>
      </section>

      <section className="brand-section">
        <span className="section-label">Fonts</span>
        <div className="brand-fonts">
          {fonts.map((f) => (
            <div key={f} className="brand-font-chip">
              <span style={{ fontFamily: f }}>{f}</span>
              <button
                type="button"
                className="brand-chip-x"
                aria-label={`Remove ${f}`}
                onClick={() => setFonts((p) => p.filter((x) => x !== f))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="brand-add-row">
          <input
            className="brand-input brand-input-sm"
            placeholder="Font family, e.g. Inter"
            value={draftFont}
            onChange={(e) => setDraftFont(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addFont();
              }
            }}
          />
          <button className="btn" type="button" onClick={addFont}>
            Add font
          </button>
        </div>
      </section>

      <section className="brand-section">
        <span className="section-label">Brand voice &amp; notes</span>
        <textarea
          className="brand-notes"
          placeholder="Tone, do's and don'ts, keywords — e.g. warm, optimistic, never corporate."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </section>
    </div>
  );
}
