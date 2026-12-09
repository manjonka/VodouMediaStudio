import { NextRequest, NextResponse } from "next/server";
import { listMedia, saveMedia, type StoredRecord } from "@/lib/mediaServer";
import type { MediaMeta, MediaType } from "@/lib/mediaTypes";

// fs access + potentially large payloads: Node runtime, generous timeout.
export const runtime = "nodejs";
export const maxDuration = 60;

const TYPES: MediaType[] = ["image", "video", "audio"];

function toMeta(r: StoredRecord): MediaMeta {
  return {
    id: r.id,
    type: r.type,
    mimeType: r.mimeType,
    prompt: r.prompt,
    createdAt: r.createdAt,
    url: `/api/media/${r.id}`,
  };
}

export async function GET() {
  try {
    const records = await listMedia();
    return NextResponse.json({ media: records.map(toMeta) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not list media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const dataUrl = typeof body?.dataUrl === "string" ? body.dataUrl : "";
    const type = body?.type as MediaType;
    const prompt = typeof body?.prompt === "string" ? body.prompt : "";

    if (!dataUrl) {
      return NextResponse.json({ error: "A dataUrl is required." }, { status: 400 });
    }
    if (!TYPES.includes(type)) {
      return NextResponse.json({ error: "Unknown media type." }, { status: 400 });
    }

    const record = await saveMedia({ dataUrl, type, prompt });
    return NextResponse.json({ media: toMeta(record) }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not save media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
