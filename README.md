<p align="center">
  <img src="public/logo.png" alt="Notekeeper" width="96">
</p>

<h1 align="center">Notekeeper</h1>

<p align="center">
  For reading, understanding and organizing research — a personal library of papers, a PDF reader with highlights and AI-assisted annotations, and notebooks and canvases for thinking across sources.<br>
  Runs in your browser and keeps everything on your device.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-5c5249?style=flat-square" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-5c5249?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-8-5c5249?style=flat-square" alt="Vite 8">
</p>

## Features

Everything is free — there are no accounts, plans or credits.

- **Library** — nested, colored categories (drag to sort and nest), item cards or rows, add papers by link (arXiv, bioRxiv, PMC, DOI, any PDF URL) or by dropping PDFs, automatic metadata, reading list, trash, search (`Ctrl/⌘ K`).
- **Reader** — PDF pages with text selection, color highlights, area highlights (Alt + drag), a scrollbar with annotation markers, zoom, and annotation cards with comments and AI quick actions (Explain / Why / Define).
- **Item panel** — Ask AI threads, free-form notes with AI summaries, and an annotations timeline with comments.
- **Notebooks** — pages with a rich-text editor, `@` mentions of your items, sources per page, and a "Talk to AI" thread.
- **Canvas** — a zoomable dotted surface for notes, images, videos and items.
- **Discover** — search the literature (OpenAlex) and build a daily topic feed; add papers to your library in one click.
- **Listen** — generate audio summaries of your items and play them back in a queue.
- Light and dark themes, backup export/import (`.zip`), and a first-run walkthrough.

## Data and AI

Your library lives in this browser (IndexedDB), PDFs included; nothing is sent to a server. Use **Settings → Data** to export or import a backup.

AI features use your own model endpoint: open **Settings → Bring your own AI**, enable it, pick a preset (Ollama runs locally — start it with `OLLAMA_ORIGINS=*` so the browser may call it; OpenAI and OpenRouter need a key), and set a model. Until an endpoint is enabled, AI actions show "AI unavailable"; everything else works with no setup.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm test           # Vitest (on Windows, run from the drive-letter path, e.g. D:\…)
```

## Cloud sync (optional)

Without any configuration the app is local-only. Point it at a [Supabase](https://supabase.com) project and an **Account** group appears in Settings: sign in with a magic link or Google, and your library (PDFs included) syncs across devices. Everything still lives on each device; the cloud is a second copy.

1. Create a Supabase project, then push the schema (`supabase/migrations`):
   ```sh
   npx supabase login
   npm run db:link -- --project-ref <ref>
   npm run db:push
   ```
2. In the Supabase dashboard, **Authentication → URL configuration**: set the site URL (and add every URL you deploy to under redirect URLs) — magic links send people back there. Optionally enable Google under **Authentication → Providers**.
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → API). Set the same two variables in Vercel; the names the Vercel Supabase integration creates (`SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, …) work as well.

How it works: every local write is stamped and queued; the queue is pushed in dependency order and changes are pulled per table from a cursor, last write wins. Deletes travel as tombstones, and file bytes go to a private Storage bucket and are fetched on demand on other devices.

## Built with

React 19, TypeScript, Vite 8, Tailwind 4, Radix primitives, dnd-kit, Tiptap, pdf.js, Dexie.
