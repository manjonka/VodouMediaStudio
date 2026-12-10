import { NextRequest, NextResponse } from "next/server";
import { listProjects, saveProject } from "@/lib/projectStore";

export const runtime = "nodejs";

// GET /api/projects — list saved Director projects (most recent first).
export async function GET() {
  try {
    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not list projects.";
    console.error("[api/projects] GET", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/projects — create or update a project (upsert when `id` is present).
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid project." }, { status: 400 });
    }
    const project = await saveProject({
      id: typeof body.id === "string" ? body.id : undefined,
      title: typeof body.title === "string" ? body.title : "Untitled project",
      concept: typeof body.concept === "string" ? body.concept : "",
      sceneCount: Number(body.sceneCount) || 0,
      voice: typeof body.voice === "string" ? body.voice : "",
      charId: typeof body.charId === "string" ? body.charId : "",
      worldId: typeof body.worldId === "string" ? body.worldId : "",
      scenes: Array.isArray(body.scenes) ? body.scenes : [],
    });
    return NextResponse.json({ project });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save project.";
    console.error("[api/projects] POST", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
