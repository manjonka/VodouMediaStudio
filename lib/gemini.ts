import { GoogleGenAI } from "@google/genai";

/**
 * Server-only Gemini wrapper. Holds the API key, calls the image model for
 * both text-to-image generation and image editing, and normalizes the result.
 * This module must never be imported into a client component.
 */

// 1K generations use the cheaper Flash model; 2K/4K require the Pro model,
// which is the only one that supports the `imageSize` option.
const FLASH_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
const PRO_MODEL = process.env.GEMINI_PRO_IMAGE_MODEL || "gemini-3-pro-image";

export type Resolution = "1K" | "2K" | "4K";

export interface GenerateOptions {
  aspectRatio?: string;
  resolution?: Resolution;
  /**
   * Optional reference images (e.g. a saved character) whose likeness the model
   * should carry into the generated image.
   */
  references?: StudioImage[];
}

let client: GoogleGenAI | null = null;

export function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Copy .env.example to .env and add your key."
    );
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

/** A raw image: base64 payload (no `data:` prefix) plus its MIME type. */
export interface StudioImage {
  mimeType: string;
  data: string;
}

// The SDK's response types are loosely shaped; we read defensively.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractImage(response: any): StudioImage {
  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const imagePart = parts.find((p: any) => p?.inlineData?.data);
  if (imagePart) {
    return {
      mimeType: imagePart.inlineData.mimeType || "image/png",
      data: imagePart.inlineData.data as string,
    };
  }

  // No image came back. The model often explains why in a text part
  // (e.g. a safety refusal); surface it so the user understands.
  const text = parts
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((p: any) => p?.text)
    .filter(Boolean)
    .join(" ")
    .trim();
  throw new Error(
    text ? `The model returned no image: ${text}` : "The model returned no image."
  );
}

/** Generate a brand-new image from a text prompt. */
export async function generateImage(
  prompt: string,
  opts: GenerateOptions = {}
): Promise<StudioImage> {
  const ai = getClient();
  const resolution = opts.resolution ?? "1K";
  const usePro = resolution !== "1K";
  const model = usePro ? PRO_MODEL : FLASH_MODEL;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const imageConfig: Record<string, any> = {};
  if (opts.aspectRatio) imageConfig.aspectRatio = opts.aspectRatio;
  // `imageSize` is only supported by the Pro model; Flash rejects it, so we
  // only send it when routing 2K/4K to Pro.
  if (usePro) imageConfig.imageSize = resolution;

  // With reference images, send a parts array (images first, then the prompt)
  // so the model conditions the output on them; otherwise a plain string.
  const refs = opts.references ?? [];
  const contents = refs.length
    ? [
        {
          role: "user",
          parts: [
            ...refs.map((r) => ({
              inlineData: { mimeType: r.mimeType, data: r.data },
            })),
            { text: prompt },
          ],
        },
      ]
    : prompt;

  const response = await ai.models.generateContent({
    model,
    contents,
    config: { imageConfig },
  });
  return extractImage(response);
}

// Aspect ratios the image models accept for `imageConfig.aspectRatio`.
const SUPPORTED_RATIOS: [string, number][] = [
  ["1:1", 1],
  ["2:3", 2 / 3],
  ["3:2", 3 / 2],
  ["3:4", 3 / 4],
  ["4:3", 4 / 3],
  ["4:5", 4 / 5],
  ["5:4", 5 / 4],
  ["9:16", 9 / 16],
  ["16:9", 16 / 9],
  ["21:9", 21 / 9],
];

/** The supported aspect ratio closest to width/height (compared in log space). */
function closestRatio(width: number, height: number): string {
  const target = Math.log(width / height);
  let best = SUPPORTED_RATIOS[0];
  for (const r of SUPPORTED_RATIOS) {
    if (Math.abs(Math.log(r[1]) - target) < Math.abs(Math.log(best[1]) - target)) {
      best = r;
    }
  }
  return best[0];
}

/** Smallest output tier whose long side covers the source's long side. */
function resolutionFor(width: number, height: number): Resolution {
  const longSide = Math.max(width, height);
  if (longSide <= 1024) return "1K";
  if (longSide <= 2048) return "2K";
  return "4K";
}

const PASSTHROUGH_FORMATS = new Set(["jpeg", "png", "webp"]);

/**
 * Produce an edited image from an existing one plus an instruction prompt.
 * The result always has the source's exact pixel dimensions (and therefore its
 * aspect ratio): the model is asked for the closest supported ratio at a size
 * tier that covers the source, and its output is then fitted to the source's
 * width x height.
 */
export async function editImage(
  base: StudioImage,
  instruction: string
): Promise<StudioImage> {
  const ai = getClient();
  const { default: sharp } = await import("sharp");

  const sourceBuffer = Buffer.from(base.data, "base64");
  const meta = await sharp(sourceBuffer).metadata();
  // Respect EXIF rotation: a portrait phone photo is stored landscape.
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;
  if (!width || !height) {
    throw new Error("Could not read the source image's dimensions.");
  }

  const resolution = resolutionFor(width, height);
  const usePro = resolution !== "1K";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const imageConfig: Record<string, any> = {
    aspectRatio: closestRatio(width, height),
  };
  if (usePro) imageConfig.imageSize = resolution;

  const response = await ai.models.generateContent({
    model: usePro ? PRO_MODEL : FLASH_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: base.mimeType, data: base.data } },
          {
            text: `${instruction}\n\nKeep the exact framing, composition and aspect ratio of the original image.`,
          },
        ],
      },
    ],
    config: { imageConfig },
  });
  const edited = extractImage(response);

  // Fit the model's output to the source's exact pixel size. The ratio is
  // already the closest supported one, so `cover` crops at most a sliver.
  const format = PASSTHROUGH_FORMATS.has(meta.format ?? "")
    ? (meta.format as "jpeg" | "png" | "webp")
    : "png";
  let pipeline = sharp(Buffer.from(edited.data, "base64"))
    .rotate()
    .resize(width, height, { fit: "cover", position: "centre" });
  pipeline =
    format === "jpeg"
      ? pipeline.jpeg({ quality: 95 })
      : format === "webp"
        ? pipeline.webp({ quality: 95 })
        : pipeline.png();
  const out = await pipeline.toBuffer();

  return { mimeType: `image/${format}`, data: out.toString("base64") };
}
