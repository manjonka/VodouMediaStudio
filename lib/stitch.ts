// Server-side MP4 stitching with ffmpeg. Takes a storyboard's per-scene media
// (a still image or a video clip, plus optional narration) and renders one
// continuous MP4: each scene is normalised to a common size/codec, then the
// scenes are concatenated. Node-only (spawns ffmpeg, writes temp files) — never
// import from a client component. The /api/stitch route is its caller.

import { spawn } from "child_process";
import { existsSync, promises as fs } from "fs";
import os from "os";
import path from "path";

// Output format shared by every segment so concatenation is seamless.
const W = 1280;
const H = 720;
const FPS = 30;
const STILL_SECONDS = 3; // a silent scene (no narration) shows this long

/** Resolve an ffmpeg binary: an override, PATH, or a common install path. */
function resolveFfmpeg(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  for (const p of [
    "/opt/homebrew/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
    "/usr/bin/ffmpeg",
  ]) {
    if (existsSync(p)) return p;
  }
  return "ffmpeg"; // fall back to PATH
}

const FFMPEG = resolveFfmpeg();

/** One scene's resolved media. A visual (video preferred over image) is required. */
export interface StitchScene {
  image?: { buffer: Buffer; mimeType: string };
  video?: { buffer: Buffer; mimeType: string };
  audio?: { buffer: Buffer; mimeType: string };
}

function extFor(mimeType: string, fallback: string): string {
  const map: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "audio/aac": ".aac",
  };
  return map[mimeType] ?? fallback;
}

/** Run ffmpeg, rejecting with the tail of stderr (or a clear "not installed"). */
function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("error", (e: NodeJS.ErrnoException) => {
      reject(
        e.code === "ENOENT"
          ? new Error(
              "ffmpeg was not found on the server. Install ffmpeg or set FFMPEG_PATH."
            )
          : e
      );
    });
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(
            stderr.trim().split("\n").slice(-4).join("\n") ||
              `ffmpeg exited with code ${code}.`
          )
        );
    });
  });
}

// Normalise any input to the shared frame: fit within WxH, pad, fix fps/sar.
const VF = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS}`;

const ENCODE = [
  "-c:v",
  "libx264",
  "-preset",
  "veryfast",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-ar",
  "44100",
  "-ac",
  "2",
  "-b:a",
  "160k",
];

/**
 * Render each scene to a uniform segment, then concatenate into one MP4.
 * Returns the finished MP4 bytes. Throws if no scene has a visual.
 */
export async function stitchScenes(scenes: StitchScene[]): Promise<Buffer> {
  const usable = scenes.filter((s) => s.video || s.image);
  if (usable.length === 0) {
    throw new Error("No scenes with an image or clip to stitch.");
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vodou-stitch-"));
  try {
    const segments: string[] = [];

    for (let i = 0; i < usable.length; i++) {
      const scene = usable[i];
      const segPath = path.join(dir, `seg-${i}.mp4`);
      const args: string[] = [];

      // Visual input: a clip (looped to cover the narration) or a still.
      if (scene.video) {
        const vp = path.join(dir, `vid-${i}${extFor(scene.video.mimeType, ".mp4")}`);
        await fs.writeFile(vp, scene.video.buffer);
        args.push("-stream_loop", "-1", "-i", vp);
      } else if (scene.image) {
        const ip = path.join(dir, `img-${i}${extFor(scene.image.mimeType, ".png")}`);
        await fs.writeFile(ip, scene.image.buffer);
        args.push("-loop", "1", "-i", ip);
      }

      // Audio input: the narration, or generated silence to keep streams uniform.
      const hasAudio = Boolean(scene.audio);
      if (scene.audio) {
        const ap = path.join(dir, `aud-${i}${extFor(scene.audio.mimeType, ".wav")}`);
        await fs.writeFile(ap, scene.audio.buffer);
        args.push("-i", ap);
      } else {
        args.push(
          "-f",
          "lavfi",
          "-i",
          "anullsrc=channel_layout=stereo:sample_rate=44100"
        );
      }

      // Narration sets the length; a silent scene gets a fixed hold.
      if (hasAudio) args.push("-shortest");
      else args.push("-t", String(STILL_SECONDS));

      args.push(
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-vf",
        VF,
        ...ENCODE,
        "-y",
        segPath
      );

      await runFfmpeg(args);
      segments.push(segPath);
    }

    // Concatenate the segments. Re-encode (not -c copy) so tiny per-segment
    // header differences can never break the join.
    const listPath = path.join(dir, "segments.txt");
    await fs.writeFile(
      listPath,
      segments.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
      "utf8"
    );
    const outPath = path.join(dir, "final.mp4");
    await runFfmpeg([
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      ...ENCODE,
      "-movflags",
      "+faststart",
      "-y",
      outPath,
    ]);

    return await fs.readFile(outPath);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
