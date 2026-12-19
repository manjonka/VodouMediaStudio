"use client";

import { useMemo, useState } from "react";
import { useMedia } from "./MediaContext";
import type { MediaType } from "@/lib/mediaTypes";
import { downloadImageAs, type SaveFormat } from "@/lib/saveImage";

const SAVE_FORMATS: SaveFormat[] = ["png", "jpeg", "webp"];

type Filter = "all" | MediaType;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "image", label: "Images" },
  { key: "video", label: "Video" },
  { key: "audio", label: "Audio" },
];

function extFor(mime: string): string {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  return "bin";
}

export default function MediaGallery() {
  const { media, removeMedia, addMedia, getDataUrl } = useMedia();
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editInstruction, setEditInstruction] = useState("");
  const [editing, setEditing] = useState(false);

  const shown = useMemo(
    () => (filter === "all" ? media : media.filter((m) => m.type === filter)),
    [media, filter]
  );

  // The media item currently open full-size (any type).
  const openItem = useMemo(
    () => media.find((m) => m.id === openId) ?? null,
    [media, openId]
  );

  const openMedia = (id: string) => {
    setOpenId(id);
    setSaveError(null);
    setEditInstruction("");
  };

  // Re-encode an image to the chosen format and download it.
  const saveAs = async (
    item: { id: string; url: string },
    fmt: SaveFormat
  ) => {
    setSaveError(null);
    try {
      await downloadImageAs(item.url, `vodou-${item.id.slice(0, 8)}`, fmt);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaveError(msg);
      console.error(msg);
    }
  };

  // Apply an instruction edit to the open image, saving the result as a new
  // Media image (non-destructive) and showing it.
  const handleEdit = async () => {
    const instruction = editInstruction.trim();
    if (!openItem || !instruction || editing) return;
    setEditing(true);
    setSaveError(null);
    try {
      const src = await getDataUrl(openItem.id);
      if (!src) throw new Error("Could not read the source image.");
      const res = await fetch("/api/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: src, instruction }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      const created = await addMedia(data.dataUrl, {
        type: "image",
        prompt: `${openItem.prompt || "Image"} — ${instruction}`,
      });
      setEditInstruction("");
      if (created) setOpenId(created.id);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setEditing(false);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Media</h1>
        <p className="subtitle">
          Everything you generate — images, video, and audio — saved here on this
          device.
        </p>
      </header>

      <div className="seg">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`seg-btn${filter === f.key ? " active" : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Errors from a tile's Save buttons (the lightbox shows its own). */}
      {saveError && !openItem && <div className="error">{saveError}</div>}

      {shown.length === 0 ? (
        <p className="empty">
          {media.length === 0
            ? "No media yet — images, video, and audio you generate will collect here."
            : "Nothing in this category yet."}
        </p>
      ) : (
        <div className="media-grid">
          {shown.map((m) => (
            <div key={m.id} className="media-tile">
              <div className="media-preview">
                {m.type === "image" && (
                  <button
                    type="button"
                    className="media-open"
                    onClick={() => openMedia(m.id)}
                    title="Click to view full size"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.prompt} className="media-img" />
                  </button>
                )}
                {m.type === "video" && (
                  // eslint-disable-next-line jsx-a11y/media-has-caption
                  <video src={m.url} controls className="media-video" />
                )}
                {m.type === "audio" && (
                  <div className="media-audio">
                    <span className="media-audio-icon" aria-hidden>
                      ♪
                    </span>
                    {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                    <audio src={m.url} controls className="media-audio-player" />
                  </div>
                )}
                <span className={`media-badge media-badge-${m.type}`}>
                  {m.type}
                </span>
              </div>
              <div className="media-meta">
                <span className="media-caption" title={m.prompt}>
                  {m.prompt || "Untitled"}
                </span>
                <div className="media-actions">
                  {m.type === "image" ? (
                    <>
                      <span className="media-saveas-label">Save</span>
                      {SAVE_FORMATS.map((fmt) => (
                        <button
                          key={fmt}
                          className="media-link"
                          onClick={() => saveAs(m, fmt)}
                        >
                          {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
                        </button>
                      ))}
                      <button
                        className="media-link"
                        onClick={() => openMedia(m.id)}
                      >
                        Edit
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="media-link"
                        onClick={() => openMedia(m.id)}
                      >
                        Open
                      </button>
                      <a
                        className="media-link"
                        href={m.url}
                        download={`vodou-${m.id.slice(0, 8)}.${extFor(
                          m.mimeType
                        )}`}
                      >
                        Download
                      </a>
                    </>
                  )}
                  <button
                    className="media-link media-remove"
                    onClick={() => removeMedia(m.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {openItem && (
        <div
          className="backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenId(null);
          }}
        >
          <div className="media-lightbox">
            <button
              className="close"
              onClick={() => setOpenId(null)}
              aria-label="Close"
            >
              ×
            </button>
            {openItem.type === "image" && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={openItem.url}
                alt={openItem.prompt}
                className="media-lightbox-img"
              />
            )}
            {openItem.type === "video" && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video
                src={openItem.url}
                controls
                autoPlay
                className="media-lightbox-video"
              />
            )}
            {openItem.type === "audio" && (
              <div className="media-lightbox-audio">
                <span className="media-lightbox-audio-icon" aria-hidden>
                  ♪
                </span>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio src={openItem.url} controls autoPlay />
              </div>
            )}
            <div className="media-lightbox-bar">
              <span className="media-lightbox-caption" title={openItem.prompt}>
                {openItem.prompt || "Untitled"}
              </span>
              <div className="media-actions">
                {openItem.type === "image" ? (
                  <>
                    <span className="media-saveas-label">Save as</span>
                    {SAVE_FORMATS.map((fmt) => (
                      <button
                        key={fmt}
                        className="media-link"
                        onClick={() => saveAs(openItem, fmt)}
                      >
                        {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
                      </button>
                    ))}
                  </>
                ) : (
                  <a
                    className="media-link"
                    href={openItem.url}
                    download={`vodou-${openItem.id.slice(0, 8)}.${extFor(
                      openItem.mimeType
                    )}`}
                  >
                    Download
                  </a>
                )}
                <button
                  className="media-link media-remove"
                  onClick={() => {
                    removeMedia(openItem.id);
                    setOpenId(null);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
            {saveError && <div className="media-save-error">{saveError}</div>}
            {openItem.type === "image" && (
              <div className="media-edit">
                <span className="media-saveas-label">
                  Edit with an instruction
                </span>
                <textarea
                  className="media-edit-input"
                  placeholder="e.g. make it nighttime, add soft rain, warmer tones"
                  value={editInstruction}
                  onChange={(e) => setEditInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      handleEdit();
                    }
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
