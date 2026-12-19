import { NextRequest, NextResponse } from "next/server";
import { editImage, type StudioImage } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 120;

function parseDataUrl(dataUrl: unknown): StudioImage | null {
  if (typeof dataUrl !== "string") return null;
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const instruction =
      body && typeof body.instruction === "string"
        ? body.instruction.trim()
        : "";
    const base = parseDataUrl(body?.dataUrl);

    if (!base) {
      return NextResponse.json(
        { error: "A valid source image (dataUrl) is required." },
        { status: 400 }
      );
    }
    if (!instruction) {
      return NextResponse.json(
        { error: "An edit instruction is required." },
        { status: 400 }
      );
    }

    const image = await editImage(base, instruction);
    return NextResponse.json({
      mimeType: image.mimeType,
      dataUrl: `data:${image.mimeType};base64,${image.data}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Image edit failed.";
    console.error("[api/edit]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
