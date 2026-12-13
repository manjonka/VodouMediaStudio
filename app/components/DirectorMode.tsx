"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCharacters } from "./CharacterContext";
import { useWorlds } from "./WorldContext";
import { useMedia } from "./MediaContext";
import { useBrandKit } from "./useBrandKit";
import {
  brandNudge,
  hasBrand,
  brandLogoRefs,
  BRAND_LOGO_HINT,
} from "@/lib/brandPrompt";
import { VOICES, voiceLabel } from "@/lib/voices";

/** A storyboard scene plus the media produced for it. */
interface Scene {
  id: string;
  title: string;
  visual: string;
  narration: string;
  imageUrl?: string;
  audioUrl?: string;
  videoUrl?: string;
  status: "idle" | "working" | "done" | "error";
  videoStatus?: "idle" | "working" | "done" | "error";
  error?: string;
  videoError?: string;
}

/** Fetch any URL (server media or data URL) and read it as a data URL. */
async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = () => reject(fr.error ?? new Error("Could not read media."));
    fr.readAsDataURL(blob);
  });
}

/** A saved project as returned by /api/projects (scenes reference media URLs). */
export interface SavedProject {
  id: string;
  title: string;
  concept: string;
  sceneCount: number;
  voice: string;
  charId: string;
  worldId: string;
  scenes: {
    title: string;
    visual: string;
    narration: string;
    imageUrl?: string;
    audioUrl?: string;
    videoUrl?: string;
  }[];
  updatedAt?: number;
}

const SCENE_COUNTS = [3, 4, 5, 6];

async function postJSON(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status}).`);
  return data;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Director Mode: turn a concept into a storyboard. First the director plans an
 * editable scene breakdown; then it produces an image + narration per scene by
 * chaining the Image and Audio tools, reusing a chosen Character/World for
 * consistency. The finished scenes play back as a sequence.
 */
export default function DirectorMode({
  openProjectId,
  onProjectOpened,
}: {
  openProjectId?: string | null;
  onProjectOpened?: () => void;
} = {}) {
  const { characters } = useCharacters();
  const { worlds } = useWorlds();
  const { addMedia } = useMedia();
  const brand = useBrandKit();
  const brandAvailable = hasBrand(brand);
  const brandHasLogo = (brand?.logos.length ?? 0) > 0;

  const [concept, setConcept] = useState("");
  const [useBrand, setUseBrand] = useState(false);
  const [charId, setCharId] = useState<string>("");
  const [worldId, setWorldId] = useState<string>("");
  const [voice, setVoice] = useState<string>("Kore");
  const [sceneCount, setSceneCount] = useState(4);

  const [title, setTitle] = useState("");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [directing, setDirecting] = useState(false);
  const [producing, setProducing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [animatingAll, setAnimatingAll] = useState(false);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [savingProject, setSavingProject] = useState(false);
  const audioRefs = useRef<(HTMLAudioElement | null)[]>([]);
  const previewRef = useRef<HTMLAudioElement | null>(null);

  // Load the saved-project list once on mount.
  const refreshProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      const data = res.ok ? await res.json() : { projects: [] };
      if (Array.isArray(data?.projects)) setProjects(data.projects);
    } catch {
      /* listing is best-effort */
    }
  }, []);
  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  // Save the current storyboard (creating, or updating the loaded project).
  const handleSaveProject = useCallback(async () => {
    if (savingProject || producing || scenes.length === 0) return;
    setSavingProject(true);
    setError(null);
    try {
      const data = await postJSON("/api/projects", {
        id: projectId ?? undefined,
        title: title || "Untitled project",
        concept,
        sceneCount,
        voice,
        charId,
        worldId,
        scenes: scenes.map((s) => ({
          title: s.title,
          visual: s.visual,
          narration: s.narration,
          imageUrl: s.imageUrl,
          audioUrl: s.audioUrl,
          videoUrl: s.videoUrl,
        })),
      });
      if (data?.project?.id) setProjectId(data.project.id);
      await refreshProjects();
    } catch (e) {
      setError(msg(e));
    } finally {
      setSavingProject(false);
    }
  }, [
    savingProject,
    producing,
    scenes,
    projectId,
    title,
    concept,
    sceneCount,
    voice,
    charId,
    worldId,
    refreshProjects,
  ]);

  // Load a saved project back into the editor.
  const loadProject = useCallback(
    (p: SavedProject) => {
      if (producing) return;
      setConcept(p.concept ?? "");
      setSceneCount(p.sceneCount || p.scenes.length || 4);
      setVoice(p.voice || "Kore");
      setCharId(p.charId ?? "");
      setWorldId(p.worldId ?? "");
      setTitle(p.title ?? "Storyboard");
      setScenes(
        p.scenes.map((s) => ({
          id: crypto.randomUUID(),
          title: s.title,
          visual: s.visual,
          narration: s.narration,
          imageUrl: s.imageUrl,
          audioUrl: s.audioUrl,
          videoUrl: s.videoUrl,
          status: s.imageUrl || s.videoUrl ? "done" : "idle",
          videoStatus: s.videoUrl ? "done" : undefined,
        }))
      );
      setProjectId(p.id);
      setExportUrl(null);
      setError(null);
    },
    [producing]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      try {
        await fetch(`/api/projects/${id}`, { method: "DELETE" });
      } catch {
        /* ignore */
      }
      if (projectId === id) setProjectId(null);
      await refreshProjects();
    },
    [projectId, refreshProjects]
  );

  // Open a project requested from elsewhere (the Director Projects gallery).
  useEffect(() => {
    if (!openProjectId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${openProjectId}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.project) loadProject(data.project);
        }
      } catch {
        /* ignore */
      } finally {
        // Only the live (non-cancelled) run clears the request, so React's dev
        // double-invoke can't clear it before the real load lands.
        if (!cancelled) onProjectOpened?.();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openProjectId, loadProject, onProjectOpened]);

  const previewVoice = () => {
    const el = previewRef.current;
    if (!el) return;
    el.src = `/voice-samples/${voice}.mp3`;
    el.currentTime = 0;
    void el.play().catch(() => {});
  };

  const character = characters.find((c) => c.id === charId) ?? null;
  const world = worlds.find((w) => w.id === worldId) ?? null;

  const handleDirect = useCallback(async () => {
    const c = concept.trim();
    if (!c || directing || producing) return;
    setDirecting(true);
    setError(null);
    try {
      const data = await postJSON("/api/direct", { concept: c, sceneCount });
      setTitle(typeof data.title === "string" ? data.title : "Storyboard");
      setScenes(
        (Array.isArray(data.scenes) ? data.scenes : []).map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (s: any): Scene => ({
            id: crypto.randomUUID(),
            title: String(s?.title ?? "Scene"),
            visual: String(s?.visual ?? ""),
            narration: String(s?.narration ?? ""),
            status: "idle",
          })
        )
      );
    } catch (e) {
      setError(msg(e));
    } finally {
      setDirecting(false);
    }
  }, [concept, sceneCount, directing, producing]);

  const updateScene = (id: string, patch: Partial<Scene>) =>
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const removeScene = (id: string) =>
    setScenes((prev) => prev.filter((s) => s.id !== id));

  const handleProduce = useCallback(async () => {
    if (producing || directing || scenes.length === 0) return;
    setProducing(true);
    setError(null);
    const charNudge = character
      ? "\n\nFeature this exact character — keep their face, hair, and overall identity consistent with the reference image."
      : "";
    const worldNudge = world
      ? "\n\nSet this shot within the provided environment image."
      : "";
    const brandBit = useBrand ? brandNudge(brand) : "";
    // Resolve the brand logo once for the whole run, not per scene.
    const brandLogos = useBrand ? await brandLogoRefs(brand) : [];
    const brandLogoBit = brandLogos.length > 0 ? BRAND_LOGO_HINT : "";

    // Snapshot the ids so edits mid-run don't shift the loop.
    const list = scenes;
    for (const scene of list) {
      updateScene(scene.id, { status: "working", error: undefined });
      try {
        const references: string[] = [];
        if (character) references.push(character.dataUrl);
        if (world) references.push(world.imageUrl);
        if (brandLogos.length > 0) references.push(...brandLogos);

        const img = await postJSON("/api/generate", {
          prompt: scene.visual + charNudge + worldNudge + brandBit + brandLogoBit,
          aspectRatio: "16:9",
          resolution: "1K",
          references,
        });
        // Save to the Media library and reference the stable server URL, so the
        // storyboard stays small enough to persist and to stitch server-side.
        const imgItem = await addMedia(img.dataUrl, {
          type: "image",
          prompt: `🎬 ${scene.title}`,
        });
        const imageUrl = imgItem?.url ?? img.dataUrl;

        let audioUrl: string | undefined;
        if (scene.narration.trim()) {
          const au = await postJSON("/api/audio", {
            mode: "speech",
            text: scene.narration,
            voice,
          });
          const auItem = await addMedia(au.dataUrl, {
            type: "audio",
            prompt: `🎬 ${scene.title}`,
          });
          audioUrl = auItem?.url ?? au.dataUrl;
        }
        updateScene(scene.id, {
          imageUrl,
          audioUrl,
          status: "done",
        });
      } catch (e) {
        updateScene(scene.id, { status: "error", error: msg(e) });
      }
    }
    setProducing(false);
  }, [
    producing,
    directing,
    scenes,
    character,
    world,
    voice,
    addMedia,
    useBrand,
    brand,
  ]);

  // Animate one scene's still into a short clip via the Video tool (on demand —
  // video generation is slow and costed per clip).
  const handleAnimate = useCallback(
    async (scene: Scene) => {
      if (!scene.imageUrl || scene.videoStatus === "working" || producing) return;
      updateScene(scene.id, { videoStatus: "working", videoError: undefined });
      try {
        const imgDataUrl = await toDataUrl(scene.imageUrl);
        const vid = await postJSON("/api/video", {
          prompt: scene.visual,
          aspectRatio: "16:9",
          resolution: "360p",
          duration: "4s",
          references: [imgDataUrl],
        });
        const item = await addMedia(vid.dataUrl, {
          type: "video",
          prompt: `🎬 ${scene.title}`,
        });
        updateScene(scene.id, {
          videoUrl: item?.url ?? vid.dataUrl,
          videoStatus: "done",
        });
      } catch (e) {
        updateScene(scene.id, { videoStatus: "error", videoError: msg(e) });
      }
    },
    [producing, addMedia]
  );

  // Animate every not-yet-animated scene in sequence. Clips generate slowly, so
  // run one at a time (each scene shows its own progress) rather than in a burst.
  const handleAnimateAll = useCallback(async () => {
    if (animatingAll || producing) return;
    const todo = scenes.filter((s) => s.imageUrl && !s.videoUrl);
    if (todo.length === 0) return;
    setAnimatingAll(true);
    setError(null);
    for (const scene of todo) {
      await handleAnimate(scene);
    }
    setAnimatingAll(false);
  }, [animatingAll, producing, scenes, handleAnimate]);

  // Stitch every produced scene (clip if animated, else still) plus narration
  // into one MP4 on the server, save it to the library, and download it.
  const handleExport = useCallback(async () => {
    if (exporting || producing) return;
    setExporting(true);
    setError(null);
    setExportUrl(null);
    try {
      const payload = {
        title,
        scenes: scenes
          .filter((s) => s.imageUrl || s.videoUrl)
          .map((s) => ({
            imageUrl: s.imageUrl,
            videoUrl: s.videoUrl,
            audioUrl: s.audioUrl,
          })),
      };
      if (payload.scenes.length === 0) {
        throw new Error("Generate the storyboard first.");
      }
      const data = await postJSON("/api/stitch", payload);
      const item = await addMedia(data.dataUrl, {
        type: "video",
        prompt: `🎬 ${title || "Storyboard"} — full cut`,
      });
      const href = item?.url ?? data.dataUrl;
      setExportUrl(href);
      const a = document.createElement("a");
      a.href = href;
      a.download = `${(title || "storyboard").replace(/[^a-z0-9]+/gi, "-")}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      setError(msg(e));
    } finally {
      setExporting(false);
    }
  }, [exporting, producing, title, scenes, addMedia]);

  const playAll = useCallback(async () => {
    if (playing || producing) return;
    setPlaying(true);
    for (let i = 0; i < scenes.length; i++) {
      setCurrent(i);
      const el = audioRefs.current[i];
      if (el && scenes[i].audioUrl) {
        try {
          el.currentTime = 0;
          await el.play();
          await new Promise<void>((resolve) => {
            el.onended = () => resolve();
          });
        } catch {
          await new Promise((r) => setTimeout(r, 1200));
        }
      } else {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    setCurrent(-1);
    setPlaying(false);
  }, [playing, producing, scenes]);

  const producedCount = scenes.filter((s) => s.status === "done").length;
  const anyAudio = scenes.some((s) => s.audioUrl);
  const animatableCount = scenes.filter((s) => s.imageUrl).length;
  const animatedCount = scenes.filter((s) => s.videoUrl).length;
  const canAnimateAll = scenes.some((s) => s.imageUrl && !s.videoUrl);

  return (
    <div className="page director-studio">
      <header className="header">
        <h1 className="title">Director Mode</h1>
        <p className="subtitle">
          Describe a video. The director plans a scene-by-scene storyboard, then
          generates an image and narration for each scene.
        </p>
      </header>

      {projects.length > 0 && (
        <div className="dir-projects">
          <span className="section-label">Saved projects</span>
          <div className="dir-project-chips">
            {projects.map((p) => (
              <div
                key={p.id}
                className={`dir-project-chip${projectId === p.id ? " active" : ""}`}
              >
                <button
                  type="button"
                  className="dir-project-load"
                  onClick={() => loadProject(p)}
                  disabled={producing}
                  title={`Load “${p.title}”`}
                >
                  {p.title}
                  <span className="dir-project-count">
                    {p.scenes.length} scene{p.scenes.length === 1 ? "" : "s"}
                  </span>
                </button>
                <button
                  type="button"
                  className="dir-project-del"
                  onClick={() => deleteProject(p.id)}
                  disabled={producing}
                  aria-label={`Delete ${p.title}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="composer">
        <p className="section-label">Concept</p>
        <textarea
          placeholder="e.g. A 20-second inspirational ad for young African entrepreneurs, warm and cinematic."
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
        />

        <div className="row">
          <span className="hint">
            {character || world
              ? `Scenes will feature ${[character?.name, world?.name]
                  .filter(Boolean)
                  .join(" + ")}.`
              : "Pick a character or world to keep scenes consistent (optional)."}
          </span>
          <button
            className="btn btn-primary"
            onClick={handleDirect}
            disabled={directing || producing || !concept.trim()}
          >
            {directing && <span className="spinner" />}
            {directing
              ? "Directing…"
              : scenes.length > 0
                ? "Re-plan storyboard"
                : "Direct"}
          </button>
        </div>

        <div className="dir-controls">
          <label className="audio-field">
            <span className="section-label">Scenes</span>
            <select
              className="audio-select"
              value={sceneCount}
              onChange={(e) => setSceneCount(Number(e.target.value))}
            >
              {SCENE_COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <div className="audio-field">
            <span className="section-label">Narrator voice</span>
            <div className="voice-row">
              <select
                className="audio-select"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {voiceLabel(v)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="voice-preview-btn"
                onClick={previewVoice}
                title={`Hear ${voice}`}
                aria-label={`Preview the ${voice} voice`}
              >
                ▶
              </button>
            </div>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio ref={previewRef} className="voice-preview-audio" />
          </div>

          {characters.length > 0 && (
            <label className="audio-field">
              <span className="section-label">Character</span>
              <select
                className="audio-select"
                value={charId}
                onChange={(e) => setCharId(e.target.value)}
              >
                <option value="">None</option>
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {worlds.length > 0 && (
            <label className="audio-field">
              <span className="section-label">World</span>
              <select
                className="audio-select"
                value={worldId}
                onChange={(e) => setWorldId(e.target.value)}
              >
                <option value="">None</option>
                {worlds.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {brandAvailable && (
          <label className="dir-brand-toggle">
            <input
              type="checkbox"
              checked={useBrand}
              onChange={(e) => setUseBrand(e.target.checked)}
            />
            <span>
              Use brand kit{brand?.name ? ` (${brand.name})` : ""} — applies your
              palette, voice{brandHasLogo ? ", and logo" : ""} to every scene
            </span>
          </label>
        )}
      </div>

      {error && <div className="error">{error}</div>}

      {scenes.length > 0 && (
        <div className="dir-storyboard">
          <div className="dir-board-head">
            <h2 className="dir-board-title">{title}</h2>
            <div className="dir-board-actions">
              <button
                className="btn"
                onClick={handleSaveProject}
                disabled={
                  savingProject ||
                  producing ||
                  animatingAll ||
                  scenes.length === 0
                }
                title="Save this storyboard to reopen later"
              >
                {savingProject && <span className="spinner" />}
                {savingProject
                  ? "Saving…"
                  : projectId
                    ? "💾 Save changes"
                    : "💾 Save project"}
              </button>
              {producedCount > 0 && anyAudio && (
                <button
                  className="btn"
                  onClick={playAll}
                  disabled={playing || producing || animatingAll}
                >
                  {playing ? "Playing…" : "▶ Play storyboard"}
                </button>
              )}
              {producedCount > 0 && (
                <button
                  className="btn"
                  onClick={handleAnimateAll}
                  disabled={animatingAll || producing || !canAnimateAll}
                  title="Generate a video clip for every scene (slow)"
                >
                  {animatingAll && <span className="spinner" />}
                  {animatingAll
                    ? `Animating… (${animatedCount}/${animatableCount})`
                    : "🎬 Animate all"}
                </button>
              )}
              {producedCount > 0 && (
                <button
                  className="btn"
                  onClick={handleExport}
                  disabled={exporting || producing || animatingAll}
                  title="Stitch every scene and its narration into one MP4"
                >
                  {exporting && <span className="spinner" />}
                  {exporting ? "Exporting…" : "⬇ Export MP4"}
                </button>
              )}
              <button
                className="btn btn-primary"
                onClick={handleProduce}
                disabled={producing || directing || animatingAll}
              >
                {producing && <span className="spinner" />}
                {producing
                  ? `Producing… (${producedCount}/${scenes.length})`
                  : producedCount > 0
                    ? "Regenerate all"
                    : "Generate storyboard"}
              </button>
            </div>
          </div>

          {exportUrl && (
            <p className="dir-export-note">
              ✓ Full cut saved to your Media library.{" "}
              <a href={exportUrl} target="_blank" rel="noreferrer">
                Open the MP4
              </a>
            </p>
          )}

          <div className="dir-scenes">
            {scenes.map((s, i) => (
              <div
                key={s.id}
                className={`dir-scene${current === i ? " playing" : ""}`}
              >
                <div className="dir-scene-media">
                  {s.videoUrl ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <video
                      src={s.videoUrl}
                      controls
                      className="dir-scene-img"
                    />
                  ) : s.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.imageUrl} alt={s.title} className="dir-scene-img" />
                  ) : (
                    <div className="dir-scene-placeholder">
                      {s.status === "working" ? (
                        <span className="spinner spinner-lg" />
                      ) : s.status === "error" ? (
                        <span className="dir-scene-err">{s.error || "Failed"}</span>
                      ) : (
                        <span className="dir-scene-num">Scene {i + 1}</span>
                      )}
                    </div>
                  )}
                  <span className="dir-scene-badge">{i + 1}</span>
                  {s.videoStatus === "working" && (
                    <span className="dir-scene-vstatus">Animating…</span>
                  )}
                  {s.videoStatus === "error" && (
                    <span className="dir-scene-vstatus err">
                      {s.videoError || "Animate failed"}
                    </span>
                  )}
                </div>

                <div className="dir-scene-body">
                  <div className="dir-scene-row">
                    <strong className="dir-scene-name">{s.title}</strong>
                    <div className="dir-scene-actions">
                      {s.imageUrl && (
                        <button
                          className="media-link"
                          onClick={() => handleAnimate(s)}
                          disabled={
                            producing ||
                            animatingAll ||
                            s.videoStatus === "working"
                          }
                          title="Turn this scene's still into a short video clip"
                        >
                          {s.videoStatus === "working" && (
                            <span className="spinner" />
                          )}
                          {s.videoStatus === "working"
                            ? "Animating…"
                            : s.videoUrl
                              ? "Re-animate"
                              : "Animate"}
                        </button>
                      )}
                      <button
                        className="media-link media-remove"
                        onClick={() => removeScene(s.id)}
                        disabled={producing || animatingAll}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <span className="section-label">Visual</span>
                  <textarea
                    className="dir-scene-text"
                    value={s.visual}
                    onChange={(e) => updateScene(s.id, { visual: e.target.value })}
                    disabled={producing}
                  />

                  <span className="section-label">Narration</span>
                  <textarea
                    className="dir-scene-text dir-scene-narration"
                    value={s.narration}
                    onChange={(e) =>
                      updateScene(s.id, { narration: e.target.value })
                    }
                    disabled={producing}
                  />

                  {s.audioUrl && (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <audio
                      ref={(el) => {
                        audioRefs.current[i] = el;
                      }}
                      controls
                      src={s.audioUrl}
                      className="dir-scene-audio"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
