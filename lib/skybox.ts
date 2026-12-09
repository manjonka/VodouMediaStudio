// Server-only wrapper around the Blockade Labs Skybox AI API, used to generate
// 360° equirectangular panorama "worlds" from a text prompt.
//
// Contract (docs.blockadelabs.com): POST /skybox starts an async job and
// returns a record with an `id`; poll GET /imagine/requests/{id} until
// `status === "complete"`, then read `file_url` (the full equirectangular JPG).
// Auth is the `x-api-key` header on every request. A `skybox_style_id` is
// required; we resolve a Model 3 style by default (fastest/cheapest, available
// on the Essential API plan) unless BLOCKADE_SKYBOX_STYLE_ID overrides it.

const BASE = "https://backend.blockadelabs.com/api/v1";

export interface SkyboxResult {
  id: number;
  prompt: string;
  fileUrl: string;
  thumbUrl: string;
  depthMapUrl?: string;
}

export interface SkyboxOptions {
  prompt: string;
  negativeText?: string;
  styleId?: number;
}

function getKey(): string {
  const key = process.env.BLOCKADE_API_KEY;
  if (!key) {
    throw new Error(
      "BLOCKADE_API_KEY is not set. Add your Blockade Labs API key to .env to create worlds."
    );
  }
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Resolved default style id is cached for the process so we don't hit the
// styles endpoint on every generation.
let cachedStyleId: number | null = null;

async function resolveStyleId(key: string): Promise<number> {
  const envId = process.env.BLOCKADE_SKYBOX_STYLE_ID;
  if (envId) {
    const n = Number(envId);
    if (Number.isFinite(n) && n > 0) return n;
  }
  if (cachedStyleId != null) return cachedStyleId;

  const res = await fetch(`${BASE}/skybox/styles?model_version=3`, {
    headers: { "x-api-key": key },
  });
  if (!res.ok) {
    throw new Error(
      `Could not load skybox styles (${res.status}). Check your API key and plan.`
    );
  }
  const styles: unknown = await res.json();
  const first = Array.isArray(styles)
    ? (styles.find(
        (s): s is { id: number } =>
          typeof (s as { id?: unknown })?.id === "number"
      ) ?? null)
    : null;
  if (!first) {
    throw new Error("No skybox styles are available for this account.");
  }
  cachedStyleId = first.id;
  return cachedStyleId;
}

/**
 * Generate a 360° skybox panorama from a text prompt. Resolves once the job
 * completes (typically ~15–60s for a Model 3 style) and returns the hosted
 * image URLs. Throws a descriptive Error on failure or timeout.
 */
export async function generateSkybox(opts: SkyboxOptions): Promise<SkyboxResult> {
  const key = getKey();
  const prompt = opts.prompt.trim();
  if (!prompt) throw new Error("A prompt is required.");

  const styleId = opts.styleId ?? (await resolveStyleId(key));

  const createRes = await fetch(`${BASE}/skybox`, {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      skybox_style_id: styleId,
      prompt: prompt.slice(0, 2000),
      ...(opts.negativeText
        ? { negative_text: opts.negativeText.slice(0, 600) }
        : {}),
      max_wait: 120,
    }),
  });
  const created = await createRes
    .json()
    .catch(() => ({}) as Record<string, unknown>);
  if (!createRes.ok) {
    const raw =
      (created as { error?: unknown; message?: unknown })?.error ??
      (created as { message?: unknown })?.message;
    const msg =
      typeof raw === "string"
        ? raw
        : raw
          ? JSON.stringify(raw)
          : `Skybox request failed (${createRes.status}).`;
    throw new Error(msg);
  }

  const id = (created as { id?: unknown })?.id;
  if (typeof id !== "number") {
    throw new Error("Skybox request did not return an id.");
  }

  // Poll for completion. Model 3 is fast, but add headroom for queueing.
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    await sleep(4000);
    const pollRes = await fetch(`${BASE}/imagine/requests/${id}`, {
      headers: { "x-api-key": key },
    });
    if (!pollRes.ok) {
      if (pollRes.status === 404) throw new Error("Skybox request not found.");
      continue; // transient; keep polling
    }
    const body = await pollRes
      .json()
      .catch(() => ({}) as Record<string, unknown>);
    const record = ((body as { request?: unknown })?.request ?? body) as {
      status?: string;
      file_url?: string;
      thumb_url?: string;
      depth_map_url?: string;
      error_message?: string;
    };
    const status = record?.status ?? "";
    if (status === "complete") {
      if (!record.file_url) {
        throw new Error("Skybox completed but returned no image URL.");
      }
      return {
        id,
        prompt,
        fileUrl: record.file_url,
        thumbUrl: record.thumb_url ?? record.file_url,
        depthMapUrl: record.depth_map_url,
      };
    }
    if (status === "error" || status === "abort") {
      throw new Error(record.error_message || `Skybox generation ${status}.`);
    }
  }
  throw new Error("Skybox generation timed out. Try again.");
}
