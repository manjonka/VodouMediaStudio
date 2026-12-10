"use client";

import { useCallback, useEffect, useState } from "react";
import type { SavedProject } from "./DirectorMode";

/** Rough "time ago" label for a saved timestamp. */
function timeAgo(ms?: number): string {
  if (!ms) return "";
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ms).toLocaleDateString();
}

/**
 * The Director Projects asset view: a gallery of saved storyboards. Opening a
 * card loads that project into Director Mode (via onOpen); onNew switches to a
 * blank Director Mode.
 */
export default function DirectorProjects({
  onOpen,
  onNew,
}: {
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      const data = res.ok ? await res.json() : { projects: [] };
      setProjects(Array.isArray(data?.projects) ? data.projects : []);
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = useCallback(
    async (id: string) => {
      try {
        await fetch(`/api/projects/${id}`, { method: "DELETE" });
      } catch {
        /* ignore */
      }
      await refresh();
    },
    [refresh]
  );

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Director Projects</h1>
        <p className="subtitle">
          Your saved Director Mode storyboards. Open one to keep editing, or
          start a new one.
        </p>
      </header>

      {loading ? (
        <div className="dp-empty">
          <span className="spinner spinner-lg" />
        </div>
      ) : projects.length === 0 ? (
        <div className="dp-empty">
          <p className="ww-title">No saved projects yet</p>
          <p className="ww-sub">
            Build a storyboard in Director Mode, then use “Save project”.
          </p>
          <button className="btn btn-primary" onClick={onNew}>
            Open Director Mode
          </button>
        </div>
      ) : (
        <div className="dp-grid">
          {projects.map((p) => {
            const thumb = p.scenes.find((s) => s.imageUrl)?.imageUrl;
            return (
              <div
                key={p.id}
                className="dp-card"
                role="button"
                tabIndex={0}
                onClick={() => onOpen(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onOpen(p.id);
                }}
              >
                <div className="dp-thumb">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" />
                  ) : (
                    <span className="dp-thumb-ph">🎬</span>
                  )}
                  <button
                    type="button"
                    className="dp-del"
                    aria-label={`Delete ${p.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(p.id);
                    }}
                  >
                    ×
                  </button>
                </div>
                <div className="dp-meta">
                  <strong className="dp-title">{p.title}</strong>
                  <span className="dp-sub">
                    {p.scenes.length} scene{p.scenes.length === 1 ? "" : "s"}
                    {p.updatedAt ? ` · ${timeAgo(p.updatedAt)}` : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
