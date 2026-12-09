"use client";

import { useState } from "react";
import { VOICES } from "@/lib/voices";

/**
 * Audio tool: text-to-speech voiceover via Gemini TTS. Pick a voice, optionally
 * describe a tone, and generate a WAV you can play and download.
 */
export default function AudioStudio() {
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<string>("Kore");
  const [style, setStyle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const handleGenerate = async () => {
    const script = text.trim();
    if (!script || busy) return;
    setBusy(true);
    setError(null);
    setAudioUrl(null);
    try {
      const res = await fetch("/api/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, voice, style: style.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      setAudioUrl(data.dataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="header">
        <h1 className="title">Audio</h1>
        <p className="subtitle">
          Turn a script into a voiceover — pick a voice and an optional tone.
        </p>
      </header>

      <div className="composer">
        <p className="section-label">Script</p>
        <textarea
          placeholder="e.g. Welcome to Vodou Media Studio, where your ideas come to life."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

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

        <div className="row">
          <span className="hint">{text.trim().length} characters</span>
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={busy || !text.trim()}
          >
            {busy && <span className="spinner" />}
            {busy ? "Generating…" : "Generate voiceover"}
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {audioUrl && (
        <div className="audio-result">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={audioUrl} className="audio-player" />
          <a className="btn" href={audioUrl} download="vodou-voiceover.wav">
            Download WAV
          </a>
        </div>
      )}
    </div>
  );
}
