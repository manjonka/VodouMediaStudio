import { NextRequest, NextResponse } from "next/server";
import { generateImage, type Resolution, type StudioImage } from "@/lib/gemini";

// Run on the Node.js runtime (the SDK is not edge-compatible) and allow up to
// 60s, since image generation can take a while.
export const runtime = "nodejs";
export const maxDuration = 60;

const ASPECT_RATIOS = [
  "9:16",
  "2:3",
  "3:4",
  "4:5",
  "1:1",
  "5:4",
  "4:3",
  "3:2",
  "16:9",
  "21:9",
] as const;
const RESOLUTIONS: Resolution[] = ["1K", "2K", "4K"];

// At most this many reference images (e.g. selected characters) per request.
const MAX_REFERENCES = 3;

const DATA_URL_RE = /^data:([^;]+);base64,(.+)$/s;

/** Parse a `data:<mime>;base64,<payload>` URL into a StudioImage, or null. */
function parseDataUrl(value: unknown): StudioImage | null {
  if (typeof value !== "string") return null;
  const match = value.match(DATA_URL_RE);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const prompt =
      body && typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt) {
      return NextResponse.json(
        { error: "A prompt is required." },
        { status: 400 }
      );
    }

    // Validate against allowlists; fall back to safe defaults if unrecognized.
    const aspectRatio = ASPECT_RATIOS.includes(body?.aspectRatio)
      ? (body.aspectRatio as string)
      : "1:1";
    const resolution = RESOLUTIONS.includes(body?.resolution)
      ? (body.resolution as Resolution)
      : "1K";

    const references = Array.isArray(body?.references)
      ? body.references
          .map(parseDataUrl)
          .filter((r: StudioImage | null): r is StudioImage => r !== null)
          .slice(0, MAX_REFERENCES)
      : [];

    const image = await generateImage(prompt, {
      aspectRatio,
      resolution,
      references,
    });
    return NextResponse.json({
      mimeType: image.mimeType,
      dataUrl: `data:${image.mimeType};base64,${image.data}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Image generation failed.";
    console.error("[api/generate]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
