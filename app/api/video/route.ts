import { NextRequest, NextResponse } from "next/server";
import {
  generateVideo,
  type VideoAspect,
  type VideoResolution,
} from "@/lib/video";

// Node runtime; allow a long duration — video generation can take minutes.
export const runtime = "nodejs";
export const maxDuration = 300;

const ASPECTS: VideoAspect[] = ["16:9", "9:16"];
const RESOLUTIONS: VideoResolution[] = ["360p", "720p", "1080p"];
const DURATIONS = ["4s", "6s", "8s", "10s"];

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

    const aspectRatio: VideoAspect = ASPECTS.includes(body?.aspectRatio)
      ? body.aspectRatio
      : "16:9";
    const resolution: VideoResolution = RESOLUTIONS.includes(body?.resolution)
      ? body.resolution
      : "360p";
    const duration = DURATIONS.includes(body?.duration) ? body.duration : "6s";

    const video = await generateVideo(prompt, {
      aspectRatio,
      resolution,
      duration,
    });

    return NextResponse.json({
      mimeType: video.mimeType,
      dataUrl: `data:${video.mimeType};base64,${video.data}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Video generation failed.";
    console.error("[api/video]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
