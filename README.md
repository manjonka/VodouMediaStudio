# Vodou Media Studio

A web app to generate photorealistic images from a text prompt using the Google
Gemini API, refine them with follow-up edit instructions, and save the result as
PNG, JPG, or WEBP.

- **Generate** — type a prompt, get an image (Gemini 2.5 Flash Image).
- **Edit** — click a thumbnail to expand it, then apply an instruction prompt to
  refine the current image. Edits stack.
- **Save** — download the current image as PNG, JPG, or WEBP (converted in the
  browser).

Images live in the browser session only — nothing is stored server-side.

## Architecture

- **Next.js (App Router) + TypeScript.** The UI is a client component; two server
  API routes (`/api/generate`, `/api/edit`) call Gemini.
- **The API key never reaches the browser.** It is read server-side from the
  `GEMINI_API_KEY` environment variable only.

```
app/
  page.tsx            # UI: prompt, thumbnails, lightbox, save
  layout.tsx
  globals.css
  api/generate/route.ts   # POST { prompt } -> { dataUrl }
  api/edit/route.ts       # POST { dataUrl, instruction } -> { dataUrl }
lib/gemini.ts         # server-only Gemini wrapper (holds the key)
```

## Prerequisites

- Docker Desktop (or Docker Engine + Compose).
- A Google Gemini API key from <https://aistudio.google.com/apikey>.
  **Image generation requires a paid/billing-enabled tier.**

## Run locally (Docker)

1. Create your env file and add your key:

   ```bash
   cp .env.example .env
   ```

   Then edit `.env` and set `GEMINI_API_KEY`.

2. Start the app:

   ```bash
   docker compose up
   ```

3. Open <http://localhost:3035>.

The source folder is mounted into the container, so edits hot-reload. Stop with
`Ctrl+C` (or `docker compose down`).

## Run locally (without Docker)

```bash
npm install
cp .env.example .env   # then set GEMINI_API_KEY
npm run dev
```

## Configuration

| Variable             | Default                   | Purpose                          |
| -------------------- | ------------------------- | -------------------------------- |
| `GEMINI_API_KEY`     | — (required)              | Your Gemini API key.             |
| `GEMINI_IMAGE_MODEL` | `gemini-2.5-flash-image`  | Model used for generate + edit.  |

## Hosting later

- **Vercel:** import the repo; set `GEMINI_API_KEY` in project env vars. Vercel
  builds its own image — the `Dockerfile` is not used there.
- **DigitalOcean droplet:** build and run the production image:

  ```bash
  docker build -t vodou-media-studio .
  docker run -p 3000:3000 --env-file .env vodou-media-studio
  ```

## Roadmap

- Video generation (Veo via the Gemini API).
- Optional persistence (gallery + edit history).
