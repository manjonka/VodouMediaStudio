import { GoogleGenAI } from "@google/genai";

/**
 * Server-only video generation via Gemini Omni Flash (the current text-to-video
 * model; Veo's API-key models were deprecated/shut down in 2026). Uses the
 * Interactions API: create an interaction, poll if it runs in the background,
 * then extract the returned video bytes.
 *
 * The Interactions API / Omni models live on the v1beta endpoint, so this uses
 * a dedicated client pinned to that API version.
 */

const VIDEO_MODEL = process.env.GEMINI_VIDEO_MODEL || "gemini-omni-1.2-flash";

let videoClient: GoogleGenAI | null = null;

function getVideoClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Copy .env.example to .env and add your key."
    );
  }
  if (!videoClient) {
    videoClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
  }
  return videoClient;
}

export type VideoAspect = "16:9" | "9:16";
export type VideoResolution = "360p" | "720p" | "1080p";

export interface VideoOptions {
  aspectRatio?: VideoAspect;
  resolution?: VideoResolution;
  duration?: string; // e.g. "6s"
  /**
   * Optional reference images (e.g. a saved character) to condition the clip
   * on, so the generated video features that character.
   */
  references?: { mimeType: string; data: string }[];
}

/** A raw video: base64 payload (no `data:` prefix) plus its MIME type. */
export interface StudioVideo {
  mimeType: string;
  data: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The Interactions response nests content loosely; walk it to find the first
// video part (type 'video') that carries either inline data or a uri.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findVideoPart(node: any, seen = new Set<unknown>()): any {
  if (!node || typeof node !== "object" || seen.has(node)) return null;
  seen.add(node);
  if (node.type === "video" && (node.data || node.uri)) return node;
  const children = Array.isArray(node) ? node : Object.values(node);
  for (const child of children) {
    const found = findVideoPart(child, seen);
    if (found) return found;
  }
  return null;
}

// Large clips come back as a uri instead of inline data; download the bytes
// with the API key (mirrors the documented REST download).
async function downloadBase64(uri: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");
  const res = await fetch(uri, {
    headers: { "x-goog-api-key": apiKey },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`Failed to download the generated video (${res.status}).`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer.toString("base64");
}

export async function generateVideo(
  prompt: string,
  opts: VideoOptions = {}
): Promise<StudioVideo> {
  const ai = getVideoClient();

  const responseFormat: Record<string, string> = { type: "video" };
  if (opts.aspectRatio) responseFormat.aspect_ratio = opts.aspectRatio;
  if (opts.resolution) responseFormat.resolution = opts.resolution;
  if (opts.duration) responseFormat.duration = opts.duration;

  // With reference images, send a multimodal input (images + text) so the
  // clip features that character; otherwise a plain text prompt.
  const refs = opts.references ?? [];
  const input = refs.length
    ? [
        ...refs.map((r) => ({
          type: "image",
          mime_type: r.mimeType,
          data: r.data,
        })),
        { type: "text", text: prompt },
      ]
    : prompt;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let interaction: any = await ai.interactions.create({
    model: VIDEO_MODEL,
    input,
    response_format: responseFormat,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);

  // Usually synchronous; poll in case it runs as a background interaction.
  const deadline = Date.now() + 6 * 60 * 1000;
  while (interaction?.status === "in_progress" && Date.now() < deadline) {
    await sleep(6000);
    interaction = await ai.interactions.get(interaction.id);
  }
  if (interaction?.status === "failed" || interaction?.status === "cancelled") {
    throw new Error(`Video generation ${interaction.status}.`);
  }

  // v3 exposes a convenience `output_video`; fall back to a recursive search.
  const ov = interaction?.output_video;
  const part = ov && (ov.data || ov.uri) ? ov : findVideoPart(interaction);
  if (!part) throw new Error("The model returned no video.");

  let data: string | undefined = part.data;
  if (!data && part.uri) data = await downloadBase64(part.uri);
  if (!data) throw new Error("The model returned no video data.");

  const mimeType = part.mime_type || part.mimeType || "video/mp4";
  return { mimeType, data };
}
