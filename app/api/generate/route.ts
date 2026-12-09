import { NextRequest, NextResponse } from "next/server";
import { generateImage } from "@/lib/gemini";

// Run on the Node.js runtime (the SDK is not edge-compatible) and allow up to
// 60s, since image generation can take a while.
export const runtime = "nodejs";
export const maxDuration = 60;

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

    const image = await generateImage(prompt);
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
