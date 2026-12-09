import { NextRequest, NextResponse } from "next/server";
import { generateStoryboard } from "@/lib/direct";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CONCEPT = 2000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const concept =
      body && typeof body.concept === "string" ? body.concept.trim() : "";
    if (!concept) {
      return NextResponse.json(
        { error: "Describe what you want to create." },
        { status: 400 }
      );
    }
    if (concept.length > MAX_CONCEPT) {
      return NextResponse.json(
        { error: `Concept is too long (max ${MAX_CONCEPT} characters).` },
        { status: 400 }
      );
    }
    const sceneCount =
      body && typeof body.sceneCount === "number" ? body.sceneCount : 4;

    const storyboard = await generateStoryboard(concept, sceneCount);
    return NextResponse.json(storyboard);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not plan the storyboard.";
    console.error("[api/direct]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
