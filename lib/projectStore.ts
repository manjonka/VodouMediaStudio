// Server-side store for saved Director Mode projects. A project is a small JSON
// record (its scenes reference media by /api/media/<id> URL, not inline bytes),
// so all projects live in one index.json. Node-only (fs): never import from a
// client component. The /api/projects routes are its callers.

import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), ".data", "projects");
const INDEX_PATH = path.join(DATA_DIR, "index.json");
const SAFE_ID_RE = /^[A-Za-z0-9_-]+$/;

export interface ProjectScene {
  title: string;
  visual: string;
  narration: string;
  imageUrl?: string;
  audioUrl?: string;
  videoUrl?: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  concept: string;
  sceneCount: number;
  voice: string;
  charId: string;
  worldId: string;
  scenes: ProjectScene[];
  createdAt: number;
  updatedAt: number;
}

export function isSafeId(id: string): boolean {
  return SAFE_ID_RE.test(id);
}

async function readIndex(): Promise<ProjectRecord[]> {
  try {
    const raw = await fs.readFile(INDEX_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeIndex(records: ProjectRecord[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(INDEX_PATH, JSON.stringify(records, null, 2), "utf8");
}

/** All projects, most recently updated first. */
export async function listProjects(): Promise<ProjectRecord[]> {
  const index = await readIndex();
  return index.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<ProjectRecord | null> {
  if (!isSafeId(id)) return null;
  const index = await readIndex();
  return index.find((p) => p.id === id) ?? null;
}

/** Normalise a submitted scene to the stored shape (URLs only, no bytes). */
function coerceScene(s: unknown): ProjectScene {
  const o = (s ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return {
    title: String(o.title ?? "Scene"),
    visual: String(o.visual ?? ""),
    narration: String(o.narration ?? ""),
    imageUrl: str(o.imageUrl),
    audioUrl: str(o.audioUrl),
    videoUrl: str(o.videoUrl),
  };
}

/** Create a project, or update the one whose id is given. */
export async function saveProject(input: {
  id?: string;
  title: string;
  concept: string;
  sceneCount: number;
  voice: string;
  charId: string;
  worldId: string;
  scenes: unknown[];
}): Promise<ProjectRecord> {
  const index = await readIndex();
  const now = Date.now();
  const scenes = (Array.isArray(input.scenes) ? input.scenes : []).map(
    coerceScene
  );

  const base = {
    title: input.title || "Untitled project",
    concept: input.concept ?? "",
    sceneCount: Number(input.sceneCount) || scenes.length || 0,
    voice: input.voice ?? "",
    charId: input.charId ?? "",
    worldId: input.worldId ?? "",
    scenes,
    updatedAt: now,
  };

  if (input.id && isSafeId(input.id)) {
    const existing = index.find((p) => p.id === input.id);
    if (existing) {
      Object.assign(existing, base);
      await writeIndex(index);
      return existing;
    }
  }

  const record: ProjectRecord = {
    id: randomUUID(),
    createdAt: now,
    ...base,
  };
  index.push(record);
  await writeIndex(index);
  return record;
}

export async function deleteProject(id: string): Promise<boolean> {
  if (!isSafeId(id)) return false;
  const index = await readIndex();
  const next = index.filter((p) => p.id !== id);
  if (next.length === index.length) return false;
  await writeIndex(next);
  return true;
}
