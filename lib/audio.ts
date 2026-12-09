import { GoogleGenAI } from "@google/genai";
export { VOICES, type Voice } from "./voices";

/**
 * Server-only text-to-speech (voiceover) via Gemini's TTS models, using the
 * Interactions API on the v1beta endpoint (same transport as video). The unary
 * response is a ready-to-play WAV (24 kHz mono 16-bit PCM with a RIFF header),
 * so no manual header wrapping is needed. Pay-per-use on the same GEMINI_API_KEY
 * as image/video — no separate account.
 */

const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
const MUSIC_MODEL = process.env.GEMINI_MUSIC_MODEL || "lyria-3.5";

let audioClient: GoogleGenAI | null = null;

function getAudioClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Copy .env.example to .env and add your key."
    );
  }
  if (!audioClient) {
    audioClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
  }
  return audioClient;
}

export interface SpeechOptions {
  text: string;
  voice?: string;
  /** Optional style/tone direction, e.g. "cheerful and friendly". */
  style?: string;
}

/** Raw audio: base64 payload (no `data:` prefix) plus its MIME type. */
export interface StudioAudio {
  mimeType: string;
  data: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The Interactions response nests content loosely; walk it to find the first
// audio part that carries inline data.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findAudioPart(node: any, seen = new Set<unknown>()): any {
  if (!node || typeof node !== "object" || seen.has(node)) return null;
  seen.add(node);
  if (node.type === "audio" && node.data) return node;
  const children = Array.isArray(node) ? node : Object.values(node);
  for (const child of children) {
    const found = findAudioPart(child, seen);
    if (found) return found;
  }
  return null;
}

export async function generateSpeech(
  opts: SpeechOptions
): Promise<StudioAudio> {
  const ai = getAudioClient();
  const text = opts.text.trim();
  if (!text) throw new Error("Some text is required.");

  const annotations = opts.style
    ? [{ type: "speech_metadata", style: opts.style }]
    : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let interaction: any = await ai.interactions.create({
    model: TTS_MODEL,
    input: [
      {
        type: "user_input",
        content: [{ type: "text", text, annotations }],
      },
    ],
    response_format: { type: "audio", mime_type: "audio/wav" },
    generation_config: { speech_config: [{ voice: opts.voice || "Kore" }] },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);

  // Usually synchronous; poll in case it runs as a background interaction.
  const deadline = Date.now() + 2 * 60 * 1000;
  while (interaction?.status === "in_progress" && Date.now() < deadline) {
    await sleep(3000);
    interaction = await ai.interactions.get(interaction.id);
  }
  if (interaction?.status === "failed" || interaction?.status === "cancelled") {
    throw new Error(`Speech generation ${interaction.status}.`);
  }

  // v3 exposes a convenience `output_audio`; fall back to a recursive search.
  const oa = interaction?.output_audio;
  const part = oa && oa.data ? oa : findAudioPart(interaction);
  if (!part || !part.data) {
    throw new Error("The model returned no audio.");
  }

  const mimeType = part.mime_type || part.mimeType || "audio/wav";
  return { mimeType, data: part.data };
}

/** A generated music track plus any lyrics the model produced. */
export interface MusicResult {
  mimeType: string;
  data: string;
  lyrics?: string;
}

/**
 * Generate a music track from a text prompt via Gemini Lyria (request/response,
 * not the deprecated realtime session). Full songs take up to ~2 minutes to
 * render, so this polls with a generous deadline.
 */
export async function generateMusic(prompt: string): Promise<MusicResult> {
  const ai = getAudioClient();
  const p = prompt.trim();
  if (!p) throw new Error("A music description is required.");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let interaction: any = await ai.interactions.create({
    model: MUSIC_MODEL,
    input: p,
    response_format: { type: "audio" },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);

  const deadline = Date.now() + 5 * 60 * 1000;
  while (interaction?.status === "in_progress" && Date.now() < deadline) {
    await sleep(5000);
    interaction = await ai.interactions.get(interaction.id);
  }
  if (interaction?.status === "failed" || interaction?.status === "cancelled") {
    throw new Error(`Music generation ${interaction.status}.`);
  }

  const oa = interaction?.output_audio;
  const part = oa && oa.data ? oa : findAudioPart(interaction);
  if (!part || !part.data) {
    throw new Error("The model returned no audio.");
  }

  const mimeType = part.mime_type || part.mimeType || "audio/mpeg";
  const lyrics =
    typeof interaction?.output_text === "string" && interaction.output_text.trim()
      ? interaction.output_text.trim()
      : undefined;
  return { mimeType, data: part.data, lyrics };
}
