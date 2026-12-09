import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produces a minimal self-contained server in .next/standalone,
  // which the production Dockerfile copies for a small runtime image.
  output: "standalone",
  // Pin the workspace root to this project. Without this, a stray lockfile
  // elsewhere (e.g. in the home directory) can make Next infer the wrong root
  // and misplace the standalone output, breaking the production Docker image.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
