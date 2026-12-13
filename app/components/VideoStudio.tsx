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

interface VideoItem {
  id: string;
  dataUrl: string;
  prompt: string;
}

const ASPECTS = ["16:9", "9:16"] as const;
const RESOLUTIONS = ["360p", "720p", "1080p"] as const;
const DURATIONS = ["4s", "6s", "8s", "10s"] as const;

// Rough $/second by resolution, for an at-a-glance cost estimate.
const RATE: Record<string, number> = {
  "360p": 0.023,
  "720p": 0.07,
  "1080p": 0.104,
};

export default function VideoStudio() {
  const { characters } = useCharacters();
  const { addMedia, media, getDataUrl } = useMedia();
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [refIds, setRefIds] = useState<Set<string>>(new Set());

  // Saved images in the Media library can be reused as reference images.
  const mediaImages = useMemo(
    () => media.filter((m) => m.type === "image"),
    [media]
  );

  const toggleRef = useCallback((id: string) => {
    setRefIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<string>("16:9");
  const [resolution, setResolution] = useState<string>("360p");
  const [duration, setDuration] = useState<string>("6s");
  const [useBrand, setUseBrand] = useState(false);
  const brand = useBrandKit();
  const brandAvailable = hasBrand(brand);
  const brandHasLogo = (brand?.logos.length ?? 0) > 0;
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);

  const seconds = parseInt(duration, 10) || 0;
  const estimate = (RATE[resolution] * seconds).toFixed(2);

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
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          aspectRatio,
          resolution,
          duration,
          references,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status}).`);
      const vprompt = character
        ? `${trimmed}  ·  with ${character.name}`
        : trimmed;
      setVideos((prev) => [
        { id: crypto.randomUUID(), dataUrl: data.dataUrl, prompt: vprompt },
        ...prev,
      ]);
      void addMedia(data.dataUrl, { type: "video", prompt: vprompt });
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
    duration,
    characters,
    selectedCharId,
    addMedia,
    refIds,
    getDataUrl,
    useBrand,
    brand,
  ]);

  return (
    <div className="page video-studio">
      <header className="header">
        <h1 className="title">Video</h1>
        <p className="subtitle">
          Describe a clip and generate it with Gemini Omni Flash (3–15s, with
          native audio).
        </p>
      </header>

      <div className="composer">
        <textarea
          placeholder="e.g. A marble rolling fast along a wooden chain-reaction track, continuous smooth cinematic shot"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />

        <div className="row">
          <span className="hint">Clips include generated audio.</span>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
          >
            {generating && <span className="spinner" />}
            {generating ? "Generating video…" : "Generate video"}
          </button>
        </div>

        <div className="output">
          <p className="section-label">Aspect ratio</p>
          <div className="res-grid">
            {ASPECTS.map((a) => (
              <button
                key={a}
                type="button"
                className={`res-btn${aspectRatio === a ? " selected" : ""}`}
                onClick={() => setAspectRatio(a)}
              >
                {a}
              </button>
            ))}
          </div>

          <p className="section-label">Resolution</p>
          <div className="res-grid">
            {RESOLUTIONS.map((r) => (
              <button
                key={r}
                type="button"
                className={`res-btn${resolution === r ? " selected" : ""}`}
                onClick={() => setResolution(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <p className="section-label">Duration</p>
          <div className="res-grid">
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                className={`res-btn${duration === d ? " selected" : ""}`}
                onClick={() => setDuration(d)}
              >
                {d}
              </button>
            ))}
          </div>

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
                  ? "Your clip will feature this character."
                  : "Pick a character to feature it in your clip."}
              </p>
            </>
          )}

          {mediaImages.length > 0 && (
            <>
              <p className="section-label">Reference images (from Media)</p>
              <div className="ref-grid">
                {mediaImages.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`ref-thumb${refIds.has(m.id) ? " selected" : ""}`}
                    onClick={() => toggleRef(m.id)}
                    aria-pressed={refIds.has(m.id)}
                    title={m.prompt}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.prompt} />
                    {refIds.has(m.id) && <span className="ref-check">✓</span>}
                  </button>
                ))}
              </div>
              <p className="hint">
                {refIds.size > 0
                  ? `${refIds.size} reference image${
                      refIds.size > 1 ? "s" : ""
                    } will guide this clip.`
                  : "Pick saved images to guide the look of your clip."}
              </p>
            </>
          )}

          <p className="hint">
            Estimated cost ≈ ${estimate} per clip ({resolution}, {duration}).
            Generation can take 1–6 minutes.
          </p>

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
      </div>

      {error && <div className="error">{error}</div>}

      {videos.length === 0 ? (
        <p className="empty">No videos yet — your clips will appear here.</p>
      ) : (
        <div className="video-list">
          {videos.map((v) => (
            <div key={v.id} className="video-card">
              <video src={v.dataUrl} controls className="video-player" />
              <div className="video-meta">
                <p className="prompt-text">{v.prompt}</p>
                <a className="btn" href={v.dataUrl} download={`vodou-${v.id.slice(0, 8)}.mp4`}>
                  Download MP4
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
