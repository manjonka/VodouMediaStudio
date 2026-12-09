import { NextRequest, NextResponse } from "next/server";
import { generateSpeech, VOICES } from "@/lib/audio";

// Node.js runtime (the SDK is not edge-compatible); allow headroom for the
// Interactions call.
export const runtime = "nodejs";
export const maxDuration = 120;

// Guard against very long inputs (the Lite TTS model caps at ~8k input tokens).
const MAX_CHARS = 5000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const text =
      body && typeof body.text === "string" ? body.text.trim() : "";
    if (!text) {
      return NextResponse.json(
        { error: "Some text is required." },
        { status: 400 }
      );
    }
    if (text.length > MAX_CHARS) {
      return NextResponse.json(
        { error: `Text is too long (max ${MAX_CHARS} characters).` },
        { status: 400 }
      );
    }

    const voice =
      body &&
      typeof body.voice === "string" &&
      (VOICES as readonly string[]).includes(body.voice)
        ? (body.voice as string)
        : "Kore";
    const style =
      body && typeof body.style === "string" && body.style.trim()
        ? body.style.trim().slice(0, 200)
        : undefined;

    const audio = await generateSpeech({ text, voice, style });
    return NextResponse.json({
      mimeType: audio.mimeType,
      dataUrl: `data:${audio.mimeType};base64,${audio.data}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Speech generation failed.";
    console.error("[api/audio]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
