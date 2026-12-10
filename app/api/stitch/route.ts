import { NextRequest, NextResponse } from "next/server";
import { stitchScenes, type StitchScene } from "@/lib/stitch";
import { readMediaFile } from "@/lib/mediaServer";

// Node runtime (spawns ffmpeg); allow time for a multi-scene encode.
export const runtime = "nodejs";
export const maxDuration = 120;

const DATA_URL_RE = /^data:([^;]+);base64,(.+)$/s;
const MEDIA_ID_RE = /\/api\/media\/([A-Za-z0-9_-]+)/;

/** Resolve a scene media reference (server URL or data URL) to its bytes. */
async function resolve(
  url: unknown
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (typeof url !== "string" || !url) return null;
  const d = DATA_URL_RE.exec(url);
  if (d) return { buffer: Buffer.from(d[2], "base64"), mimeType: d[1] };
  const m = MEDIA_ID_RE.exec(url);
  if (m) return await readMediaFile(m[1]);
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const scenesIn = Array.isArray(body?.scenes) ? body.scenes : [];
    if (scenesIn.length === 0) {
      return NextResponse.json({ error: "No scenes to stitch." }, { status: 400 });
    }

    const scenes: StitchScene[] = [];
    for (const s of scenesIn) {
      // Prefer a clip; fall back to the still. Skip the image read if a clip exists.
      const video = await resolve(s?.videoUrl);
      const image = video ? null : await resolve(s?.imageUrl);
      if (!image && !video) continue; // a scene needs a visual
      const audio = await resolve(s?.audioUrl);
      scenes.push({
        image: image ?? undefined,
        video: video ?? undefined,
        audio: audio ?? undefined,
      });
    }

    if (scenes.length === 0) {
      return NextResponse.json(
        { error: "No scenes with a generated image or clip yet." },
        { status: 400 }
      );
    }

    const mp4 = await stitchScenes(scenes);
    return NextResponse.json({
      mimeType: "video/mp4",
      dataUrl: `data:video/mp4;base64,${mp4.toString("base64")}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Stitch failed.";
    console.error("[api/stitch]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
