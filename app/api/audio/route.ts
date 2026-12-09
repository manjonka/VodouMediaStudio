import { NextRequest, NextResponse } from "next/server";
import {
  generateSpeech,
  generateMusic,
  generateDialogue,
  VOICES,
} from "@/lib/audio";

// Node.js runtime (the SDK is not edge-compatible); allow headroom for the
// Interactions call (music can take up to ~2 minutes to render).
export const runtime = "nodejs";
export const maxDuration = 300;

// Guard against very long inputs (the Lite TTS model caps at ~8k input tokens).
const MAX_CHARS = 5000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const mode =
      body && (body.mode === "music" || body.mode === "dialogue")
        ? body.mode
        : "speech";

    if (mode === "dialogue") {
      const transcript =
        body && typeof body.transcript === "string" ? body.transcript : "";
      if (!transcript.trim()) {
        return NextResponse.json(
          { error: "A dialogue script is required." },
          { status: 400 }
        );
      }
      if (transcript.length > MAX_CHARS) {
        return NextResponse.json(
          { error: `Script is too long (max ${MAX_CHARS} characters).` },
          { status: 400 }
        );
      }
      const raw = Array.isArray(body.speakers) ? body.speakers : [];
      const speakers = raw.slice(0, 2).map((s: unknown) => {
        const o = (s ?? {}) as { name?: unknown; voice?: unknown };
        return {
          name: typeof o.name === "string" ? o.name.trim().slice(0, 40) : "",
          voice: typeof o.voice === "string" ? o.voice : "",
        };
      });
      if (
        speakers.length < 2 ||
        speakers.some(
          (s: { name: string; voice: string }) =>
            !s.name || !(VOICES as readonly string[]).includes(s.voice)
        )
      ) {
        return NextResponse.json(
          { error: "Two speakers, each with a name and a valid voice, are required." },
          { status: 400 }
        );
      }
      const audio = await generateDialogue({ transcript, speakers });
      return NextResponse.json({
        mimeType: audio.mimeType,
        dataUrl: `data:${audio.mimeType};base64,${audio.data}`,
      });
    }

    if (mode === "music") {
      const prompt =
        body && typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt) {
        return NextResponse.json(
          { error: "A music description is required." },
          { status: 400 }
        );
      }
      if (prompt.length > MAX_CHARS) {
        return NextResponse.json(
          { error: `Description is too long (max ${MAX_CHARS} characters).` },
          { status: 400 }
        );
      }
      const music = await generateMusic(prompt);
      return NextResponse.json({
        mimeType: music.mimeType,
        dataUrl: `data:${music.mimeType};base64,${music.data}`,
        lyrics: music.lyrics,
      });
    }

    const text = body && typeof body.text === "string" ? body.text.trim() : "";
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
      err instanceof Error ? err.message : "Audio generation failed.";
    console.error("[api/audio]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
