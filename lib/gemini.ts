import { GoogleGenAI } from "@google/genai";

/**
 * Server-only Gemini wrapper. Holds the API key, calls the image model for
 * both text-to-image generation and image editing, and normalizes the result.
 * This module must never be imported into a client component.
 */

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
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
export async function generateImage(prompt: string): Promise<StudioImage> {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
  });
  return extractImage(response);
}

/** Produce an edited image from an existing one plus an instruction prompt. */
export async function editImage(
  base: StudioImage,
  instruction: string
): Promise<StudioImage> {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: base.mimeType, data: base.data } },
          { text: instruction },
        ],
      },
    ],
  });
  return extractImage(response);
}
