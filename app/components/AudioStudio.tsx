"use client";

import { useState } from "react";
import { VOICES } from "@/lib/voices";
import { useMedia } from "./MediaContext";

type Mode = "voiceover" | "music";

function extFor(mime: string): string {
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("ogg")) return "ogg";
  return "audio";
}

/**
 * Audio tool: voiceover (Gemini TTS) and music (Gemini Lyria). Both run through
 * the same /api/audio route on the existing Gemini key.
 */
export default function AudioStudio() {
  const { addMedia } = useMedia();
  const [mode, setMode] = useState<Mode>("voiceover");
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<string>("Kore");
  const [style, setStyle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [mime, setMime] = useState<string>("audio/wav");
  const [lyrics, setLyrics] = useState<string | null>(null);

  const handleGenerate = async () => {
    const input = text.trim();
    if (!input || busy) return;
    setBusy(true);
    setError(null);
    setAudioUrl(null);
    setLyrics(null);
    try {
      const body =
        mode === "music"
          ? { mode: "music", prompt: input }
          : { mode: "speech", text: input, voice, style: style.trim() };
      const res = await fetch("/api/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      setAudioUrl(data.dataUrl);
      setMime(data.mimeType || "audio/wav");
      setLyrics(typeof data.lyrics === "string" ? data.lyrics : null);
      void addMedia(data.dataUrl, {
        type: "audio",
        prompt: mode === "music" ? `♫ ${input}` : input,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const isMusic = mode === "music";

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Audio</h1>
        <p className="subtitle">
          Generate a spoken voiceover or an original music track.
        </p>
      </header>

      <div className="seg">
        <button
          className={`seg-btn${mode === "voiceover" ? " active" : ""}`}
          onClick={() => setMode("voiceover")}
        >
          Voiceover
        </button>
        <button
          className={`seg-btn${mode === "music" ? " active" : ""}`}
          onClick={() => setMode("music")}
        >
          Music
        </button>
      </div>

      <div className="composer">
        <p className="section-label">{isMusic ? "Describe the music" : "Script"}</p>
        <textarea
          placeholder={
            isMusic
              ? "e.g. a warm lo-fi hip-hop beat with mellow piano and vinyl crackle, relaxed tempo"
              : "e.g. Welcome to Vodou Media Studio, where your ideas come to life."
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        {!isMusic && (
          <div className="audio-controls">
            <label className="audio-field">
              <span className="section-label">Voice</span>
              <select
                className="audio-select"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="audio-field audio-field-grow">
              <span className="section-label">Tone (optional)</span>
              <input
                className="audio-input"
                type="text"
                placeholder="e.g. calm and warm; upbeat; dramatic narrator"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
              />
            </label>
          </div>
        )}

        <div className="row">
          <span className="hint">
            {isMusic
              ? "A full track can take up to a minute or two."
              : `${text.trim().length} characters`}
          </span>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={busy || !text.trim()}
          >
            {busy && <span className="spinner" />}
            {busy
              ? isMusic
                ? "Composing…"
                : "Generating…"
              : isMusic
                ? "Generate music"
                : "Generate voiceover"}
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {audioUrl && (
        <div className="audio-result">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={audioUrl} className="audio-player" />
          <a
            className="btn"
            href={audioUrl}
            download={`vodou-${isMusic ? "music" : "voiceover"}.${extFor(mime)}`}
          >
            Download {extFor(mime).toUpperCase()}
          </a>
          {lyrics && (
            <div className="audio-lyrics">
              <p className="section-label">Lyrics</p>
              <pre className="audio-lyrics-text">{lyrics}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
