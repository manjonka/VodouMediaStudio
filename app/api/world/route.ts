import { NextRequest, NextResponse } from "next/server";
import { generateSkybox } from "@/lib/skybox";

// Run on the Node.js runtime and allow time for the async Blockade Labs job to
// complete (the handler polls until the skybox is ready).
export const runtime = "nodejs";
export const maxDuration = 300;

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
    const negativeText =
      body && typeof body.negativeText === "string"
        ? body.negativeText
        : undefined;

    const result = await generateSkybox({ prompt, negativeText });
    return NextResponse.json({
      imageUrl: result.fileUrl,
      thumbUrl: result.thumbUrl,
      depthMapUrl: result.depthMapUrl,
      prompt: result.prompt,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "World generation failed.";
    console.error("[api/world]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
