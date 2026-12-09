import { getClient } from "./gemini";

/**
 * Server-only storyboard planner for Director Mode. Turns a concept into an
 * ordered list of scenes (each with a vivid image prompt and a narration line)
 * using a Gemini text model with JSON output. The per-scene media (images,
 * voiceover) is produced by the existing /api/generate and /api/audio routes.
 */

const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash";

export interface StoryboardScene {
  title: string;
  /** A vivid, self-contained image-generation prompt for this shot. */
  visual: string;
  /** One or two spoken sentences of narration for this scene. */
  narration: string;
}

export interface Storyboard {
  title: string;
  scenes: StoryboardScene[];
}

function buildPrompt(concept: string, sceneCount: number): string {
  return [
    "You are a film director and storyboard artist.",
    `Break the concept below into ${sceneCount} scenes for a short video.`,
    "Return JSON only, no prose, in exactly this shape:",
    '{"title": string, "scenes": [{"title": string, "visual": string, "narration": string}]}.',
    '"visual" must be a vivid, self-contained image-generation prompt describing one cinematic shot (setting, subject, lighting, mood, camera). Do not reference other scenes.',
    '"narration" is one or two spoken sentences a voiceover would read over the shot.',
    "Keep a consistent style, subject, and tone across scenes so they read as one piece.",
    "",
    `Concept: ${concept}`,
  ].join("\n");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function coerceScene(raw: any): StoryboardScene | null {
  if (!raw || typeof raw !== "object") return null;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const visual = typeof raw.visual === "string" ? raw.visual.trim() : "";
  const narration = typeof raw.narration === "string" ? raw.narration.trim() : "";
  if (!visual && !narration) return null;
  return {
    title: title || "Scene",
    visual,
    narration,
  };
}

/** Plan a storyboard from a concept. sceneCount is clamped to 2–8. */
export async function generateStoryboard(
  concept: string,
  sceneCount = 4
): Promise<Storyboard> {
  const c = concept.trim();
  if (!c) throw new Error("A concept is required.");
  const count = Math.max(2, Math.min(8, Math.round(sceneCount) || 4));

  const ai = getClient();
  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: buildPrompt(c, count),
    config: { responseMimeType: "application/json" },
  });

  const text = (response.text || "").trim();
  if (!text) throw new Error("The director returned nothing. Try again.");

  // responseMimeType is JSON, but strip a stray code fence just in case.
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Could not parse the storyboard. Try again.");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const obj = parsed as any;
  const rawScenes = Array.isArray(obj?.scenes) ? obj.scenes : [];
  const scenes = rawScenes
    .map(coerceScene)
    .filter((s: StoryboardScene | null): s is StoryboardScene => !!s);
  if (scenes.length === 0) {
    throw new Error("The director returned no usable scenes. Try again.");
  }

  const title =
    typeof obj?.title === "string" && obj.title.trim()
      ? obj.title.trim()
      : "Untitled storyboard";
  return { title, scenes };
}
