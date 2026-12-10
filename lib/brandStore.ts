// Server-side store for the single Brand kit: a small JSON record (colors,
// fonts, notes, and logo media URLs — not bytes, so it stays tiny) at
// .data/brand/kit.json. Node-only (fs): never import from a client component.
// The /api/brand route is its caller.

import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), ".data", "brand");
const KIT_PATH = path.join(DATA_DIR, "kit.json");

export interface BrandKit {
  name: string;
  colors: string[]; // hex strings, e.g. "#1a2b3c"
  fonts: string[]; // font-family names
  notes: string; // brand voice / guidelines
  logos: string[]; // media URLs (/api/media/<id>)
  updatedAt: number;
}

const EMPTY: BrandKit = {
  name: "",
  colors: [],
  fonts: [],
  notes: "",
  logos: [],
  updatedAt: 0,
};

function strList(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, max);
}

/** The current brand kit, or an empty one if none has been saved. */
export async function getBrand(): Promise<BrandKit> {
  try {
    const raw = await fs.readFile(KIT_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<BrandKit>;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      colors: strList(parsed.colors, 24),
      fonts: strList(parsed.fonts, 12),
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      logos: strList(parsed.logos, 24),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return { ...EMPTY };
  }
}

/** Replace the saved brand kit with the given fields. */
export async function saveBrand(input: {
  name?: unknown;
  colors?: unknown;
  fonts?: unknown;
  notes?: unknown;
  logos?: unknown;
}): Promise<BrandKit> {
  const kit: BrandKit = {
    name: typeof input.name === "string" ? input.name.slice(0, 120) : "",
    colors: strList(input.colors, 24),
    fonts: strList(input.fonts, 12),
    notes: typeof input.notes === "string" ? input.notes.slice(0, 4000) : "",
    logos: strList(input.logos, 24),
    updatedAt: Date.now(),
  };
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(KIT_PATH, JSON.stringify(kit, null, 2), "utf8");
  return kit;
}
