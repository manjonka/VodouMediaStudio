// Server-side media store backed by the local filesystem. Bytes live under
// .data/media/<id>; a sibling index.json holds metadata. Node-only (fs): never
// import this from a client component. The /api/media routes are its callers.

import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import type { MediaType } from "./mediaTypes";

const DATA_DIR = path.join(process.cwd(), ".data", "media");
const INDEX_PATH = path.join(DATA_DIR, "index.json");

/** What we persist per asset (the URL is derived by the route, not stored). */
export interface StoredRecord {
  id: string;
  type: MediaType;
  mimeType: string;
  prompt: string;
  createdAt: number;
}

const DATA_URL_RE = /^data:([^;]+);base64,(.+)$/s;
// Ids are server-generated UUIDs; still validate anything used in a path.
const SAFE_ID_RE = /^[A-Za-z0-9_-]+$/;

export function isSafeId(id: string): boolean {
  return SAFE_ID_RE.test(id);
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readIndex(): Promise<StoredRecord[]> {
  try {
    const raw = await fs.readFile(INDEX_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredRecord[]) : [];
  } catch {
    // Missing or unreadable index: treat as empty.
    return [];
  }
}

async function writeIndex(records: StoredRecord[]): Promise<void> {
  await ensureDir();
  await fs.writeFile(INDEX_PATH, JSON.stringify(records, null, 2), "utf8");
}

/** Persist a base64 data URL to disk and record its metadata. */
export async function saveMedia(opts: {
  dataUrl: string;
  type: MediaType;
  prompt: string;
}): Promise<StoredRecord> {
  const m = DATA_URL_RE.exec(opts.dataUrl.trim());
  if (!m) throw new Error("Expected a base64 data URL.");
  const mimeType = m[1];
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length === 0) throw new Error("Empty media payload.");

  await ensureDir();
  const id = randomUUID();
  await fs.writeFile(path.join(DATA_DIR, id), buffer);

  const record: StoredRecord = {
    id,
    type: opts.type,
    mimeType,
    prompt: opts.prompt,
    createdAt: Date.now(),
  };
  const index = await readIndex();
  index.push(record);
  await writeIndex(index);
  return record;
}

/** All records, newest first. */
export async function listMedia(): Promise<StoredRecord[]> {
  const index = await readIndex();
  return index.sort((a, b) => b.createdAt - a.createdAt);
}

/** Read one asset's bytes and mime type, or null if it is not found. */
export async function readMediaFile(
  id: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isSafeId(id)) return null;
  const index = await readIndex();
  const record = index.find((r) => r.id === id);
  if (!record) return null;
  try {
    const buffer = await fs.readFile(path.join(DATA_DIR, id));
    return { buffer, mimeType: record.mimeType };
  } catch {
    return null;
  }
}

/** Remove an asset's bytes and its index entry. Returns true if it existed. */
export async function deleteMedia(id: string): Promise<boolean> {
  if (!isSafeId(id)) return false;
  const index = await readIndex();
  const next = index.filter((r) => r.id !== id);
  if (next.length === index.length) return false;
  await writeIndex(next);
  await fs.rm(path.join(DATA_DIR, id), { force: true });
  return true;
}
