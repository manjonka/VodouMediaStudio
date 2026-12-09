import { NextRequest, NextResponse } from "next/server";
import { deleteMedia, readMediaFile } from "@/lib/mediaServer";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// Serve an asset's raw bytes. Content is immutable per id, so it caches hard.
export async function GET(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const file = await readMediaFile(id);
  if (!file) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const existed = await deleteMedia(id);
  return NextResponse.json({ ok: existed });
}
