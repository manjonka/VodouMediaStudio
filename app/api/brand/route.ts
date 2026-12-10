import { NextRequest, NextResponse } from "next/server";
import { getBrand, saveBrand } from "@/lib/brandStore";

export const runtime = "nodejs";

// GET /api/brand — the current brand kit (empty if none saved yet).
export async function GET() {
  try {
    const brand = await getBrand();
    return NextResponse.json({ brand });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load brand kit.";
    console.error("[api/brand] GET", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/brand — save the whole brand kit.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid brand kit." }, { status: 400 });
    }
    const brand = await saveBrand({
      name: body.name,
      colors: body.colors,
      fonts: body.fonts,
      notes: body.notes,
      logos: body.logos,
    });
    return NextResponse.json({ brand });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save brand kit.";
    console.error("[api/brand] POST", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
