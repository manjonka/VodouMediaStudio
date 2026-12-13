"use client";

import { useRef, useState } from "react";
import { VOICES, voiceLabel } from "@/lib/voices";
import { useMedia } from "./MediaContext";

type Mode = "voiceover" | "dialogue" | "music";

function extFor(mime: string): string {
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("ogg")) return "ogg";
  return "audio";
}

/**
 * Audio tool: voiceover (single-voice TTS), dialogue (two-speaker TTS), and
 * music (Gemini Lyria). All run through the same /api/audio route on the
 * existing Gemini key.
 */
export default function AudioStudio() {
  const { addMedia } = useMedia();
  const [mode, setMode] = useState<Mode>("voiceover");
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<string>("Kore");
  const [style, setStyle] = useState("");
  // Two-speaker dialogue.
  const [spk1Name, setSpk1Name] = useState("Speaker 1");
  const [spk1Voice, setSpk1Voice] = useState<string>("Kore");
  const [spk2Name, setSpk2Name] = useState("Speaker 2");
  const [spk2Voice, setSpk2Voice] = useState<string>("Puck");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [mime, setMime] = useState<string>("audio/wav");
  const [lyrics, setLyrics] = useState<string | null>(null);
  const previewRef = useRef<HTMLAudioElement | null>(null);

  const previewVoice = (v: string) => {
    const el = previewRef.current;
    if (!el) return;
    el.src = `/voice-samples/${v}.mp3`;
    el.currentTime = 0;
    void el.play().catch(() => {});
  };

  const isMusic = mode === "music";
  const isDialogue = mode === "dialogue";

  const handleGenerate = async () => {
    const input = text.trim();
    if (!input || busy) return;
    setBusy(true);
    setError(null);
    setAudioUrl(null);
    setLyrics(null);
    try {
      let body: Record<string, unknown>;
      if (isMusic) {
        body = { mode: "music", prompt: input };
      } else if (isDialogue) {
        body = {
          mode: "dialogue",
          transcript: input,
          speakers: [
            { name: spk1Name.trim(), voice: spk1Voice },
            { name: spk2Name.trim(), voice: spk2Voice },
          ],
        };
      } else {
        body = { mode: "speech", text: input, voice, style: style.trim() };
      }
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
        prompt: isMusic ? `♫ ${input}` : isDialogue ? `🎭 ${input}` : input,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const scriptLabel = isMusic
    ? "Describe the music"
    : isDialogue
      ? "Dialogue script"
      : "Script";
  const placeholder = isMusic
    ? "e.g. a warm lo-fi hip-hop beat with mellow piano and vinyl crackle, relaxed tempo"
    : isDialogue
      ? `${spk1Name || "Speaker 1"}: Welcome to the show.\n${
          spk2Name || "Speaker 2"
        }: Thanks for having me!`
      : "e.g. Welcome to Vodou Media Studio, where your ideas come to life.";
  const downloadKind = isMusic ? "music" : isDialogue ? "dialogue" : "voiceover";
  const generateLabel = isMusic
    ? "Generate music"
    : isDialogue
      ? "Generate dialogue"
      : "Generate voiceover";

  return (
    <div className="page audio-studio">
      <header className="header">
        <h1 className="title">Audio</h1>
        <p className="subtitle">
          Generate a spoken voiceover, a two-speaker dialogue, or an original
          music track.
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
          className={`seg-btn${mode === "dialogue" ? " active" : ""}`}
          onClick={() => setMode("dialogue")}
        >
          Dialogue
        </button>
        <button
          className={`seg-btn${mode === "music" ? " active" : ""}`}
          onClick={() => setMode("music")}
        >
          Music
        </button>
      </div>

      <div className="composer">
        <p className="section-label">{scriptLabel}</p>
        <textarea
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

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
            {busy ? (isMusic ? "Composing…" : "Generating…") : generateLabel}
          </button>
        </div>

        {mode === "voiceover" && (
          <div className="audio-controls">
            <div className="audio-field">
              <span className="section-label">Voice</span>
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
                  onClick={() => previewVoice(voice)}
                  title={`Hear ${voice}`}
                  aria-label={`Preview the ${voice} voice`}
                >
                  ▶
                </button>
              </div>
            </div>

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

        {isDialogue && (
          <>
            <div className="audio-controls">
              <label className="audio-field audio-field-grow">
                <span className="section-label">Speaker 1 name</span>
                <input
                  className="audio-input"
                  type="text"
                  value={spk1Name}
                  onChange={(e) => setSpk1Name(e.target.value)}
                />
              </label>
              <div className="audio-field">
                <span className="section-label">Voice</span>
                <div className="voice-row">
                  <select
                    className="audio-select"
                    value={spk1Voice}
                    onChange={(e) => setSpk1Voice(e.target.value)}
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
                    onClick={() => previewVoice(spk1Voice)}
                    title={`Hear ${spk1Voice}`}
                    aria-label={`Preview the ${spk1Voice} voice`}
                  >
                    ▶
                  </button>
                </div>
              </div>
            </div>
            <div className="audio-controls">
              <label className="audio-field audio-field-grow">
                <span className="section-label">Speaker 2 name</span>
                <input
                  className="audio-input"
                  type="text"
                  value={spk2Name}
                  onChange={(e) => setSpk2Name(e.target.value)}
                />
              </label>
              <div className="audio-field">
                <span className="section-label">Voice</span>
                <div className="voice-row">
                  <select
                    className="audio-select"
                    value={spk2Voice}
                    onChange={(e) => setSpk2Voice(e.target.value)}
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
                    onClick={() => previewVoice(spk2Voice)}
                    title={`Hear ${spk2Voice}`}
                    aria-label={`Preview the ${spk2Voice} voice`}
                  >
                    ▶
                  </button>
                </div>
              </div>
            </div>
            <p className="hint">
              Start each line with a speaker name that matches the fields above.
            </p>
          </>
        )}
      </div>

      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={previewRef} className="voice-preview-audio" />

      {error && <div className="error">{error}</div>}

      {!audioUrl && (
        <p className="empty">No audio yet — your track will appear here.</p>
      )}

      {audioUrl && (
        <div className="audio-result">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio controls src={audioUrl} className="audio-player" />
          <a
            className="btn"
            href={audioUrl}
            download={`vodou-${downloadKind}.${extFor(mime)}`}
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
