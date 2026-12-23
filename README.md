<p align="center">
  <img src="public/logo.png" alt="Notekeeper" width="96">
</p>

<h1 align="center">Notekeeper</h1>

<p align="center">
  For reading, understanding and organizing research.<br>
  A personal library of papers, a PDF reader with highlights and AI-assisted annotations, and notebooks and canvases for thinking across sources — in your browser, with optional sync.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-5c5249?style=flat-square" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-5c5249?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-8-5c5249?style=flat-square" alt="Vite 8">
  <img src="https://img.shields.io/badge/Supabase-sync-5c5249?style=flat-square" alt="Supabase">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mockup-library-dark.webp">
    <img src="docs/assets/mockup-library-light.webp" alt="A category in Notekeeper: author chips, new items, and paper cards" width="1000">
  </picture>
</p>

## Contents

- [What it is](#what-it-is)
- [Features](#features)
- [Get started](#get-started)
- [Cloud sync](#cloud-sync)
- [AI](#ai)
- [Your data](#your-data)
- [Development](#development)
- [How it's built](#how-its-built)
- [License](#license)

## What it is

Notekeeper is a research library that runs entirely in the browser. Add papers by link or PDF, read and highlight them, ask your own AI model about them, keep notes, and connect ideas across papers in notebooks and canvases. Everything is free: there are no accounts to pay for, no plans and no credits. Sign in only if you want your library to follow you across devices.

## Features

### Library

Nested, colored categories you can drag to sort and nest. Items show as cards or rows with author chips, sorting and a **New items** shelf. Add a paper by pasting a link (arXiv, bioRxiv, PMC, a DOI or any PDF URL) or by dropping PDFs; the title, authors, year, abstract and a cover are filled in automatically. A reading list, trash with restore, and search (`Ctrl/⌘ K`) round it out.

### Reader

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mockup-reader-dark.webp">
    <img src="docs/assets/mockup-reader-light.webp" alt="The reader with a highlighted passage and its annotation card" width="1000">
  </picture>
</p>

PDF pages with real text selection. Select to highlight in five colors, hold **Alt** and drag for an area highlight, and every highlight becomes an annotation card with comments and AI quick actions (*Explain*, *Why*, *Define*). A slim scrollbar marks your annotations, zoom is one click, and the reader remembers where you stopped and how far you've read.

### Item panel

Beside the reader (or on its own): **Ask AI** threads about the paper, free-form **Notes** with AI summary templates, and an **Annotations** timeline with your comments.

### Notebooks and canvases

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mockup-notebook-dark.webp">
    <img src="docs/assets/mockup-notebook-light.webp" alt="A notebook page with headings, a bulleted list and a checklist" width="1000">
  </picture>
</p>

Notebooks hold pages written in a rich-text editor with a floating format toolbar and `@` mentions of your items; each page keeps its own sources and a *Talk to AI* thread. Canvases are a zoomable dotted surface for notes, images, videos and items.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/mockup-canvas-dark.webp">
    <img src="docs/assets/mockup-canvas-light.webp" alt="A canvas with note cards and a paper card" width="1000">
  </picture>
</p>

### Discover and Listen

<p align="center">
  <img src="docs/assets/discover.webp" alt="Discover: search the literature and build a topic feed" width="1000">
</p>

**Discover** searches the literature (OpenAlex) and builds a daily feed from topics you pick; results go into your library in one click. **Listen** turns items into spoken audio summaries you can queue and play.

### Starter pack

The first run seeds a *Getting started* category — a welcome paper, a notebook that explains each part of the app and an ideas canvas — so there is something to click on immediately. *Start from a template* (the wand next to **New category**) sets up a literature review, a thesis chapter or a reading group in one go.

<p align="center">
  <img src="docs/assets/templates.webp" alt="The Start from a template dialog with four templates" width="760">
</p>

### And

Light and dark themes, a first-run walkthrough, keyboard shortcuts, and backup export/import as a `.zip`.

<p align="center">
  <img src="docs/assets/library-dark.webp" alt="Dark theme" width="1000">
</p>

## Get started

```sh
git clone https://github.com/Harshul1484/Notekeeper.git
cd Notekeeper
npm install
npm run dev        # http://localhost:5173
```

That's enough for everything except sync and AI. To deploy, `npm run build` and serve `dist/` (a `vercel.json` with the SPA rewrite is included).

## Cloud sync

Sync is optional and local-first: every change lands in the browser immediately and is pushed in the background; the app keeps working offline and catches up later. The backend is a Supabase project with the same tables the app keeps locally, row-level security per user, a private storage bucket for PDFs and images, and a realtime nudge between your devices.

**Set up a project**

1. Create a project at [supabase.com](https://supabase.com/dashboard) (free plan is fine).
2. Link it and apply the schema:
   ```sh
   npx supabase login
   npm run db:link -- --project-ref <your-project-ref>
   npm run db:push            # creates the tables, policies, bucket and functions
   npx supabase config push   # auth: site URL, redirect URLs, magic links
   ```
3. Put the project's URL and anon key (Project Settings → API) in `.env` — see `.env.example`:
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon public key>
   ```
   On Vercel, add the same two variables to the project (the Vercel ↔ Supabase integration's `SUPABASE_URL` / `SUPABASE_ANON_KEY` names work too).
4. Check it: `npm run db:smoke <url> <anon-key>` signs up two throwaway users and verifies isolation, conflict handling, deletes, storage and realtime policies.

Then sign in from **Settings → Account** (magic link by email, or Google once you enable it under Authentication → Providers). Signing in on a second device pulls your library; signing out keeps the local copy.

## AI

AI features use **your own** model endpoint — nothing is sent anywhere until you configure one. Open **Settings → Bring your own AI**, enable it, pick a preset and set a model:

- **Ollama** (free, local): start it with `OLLAMA_ORIGINS=*` so the browser may call it; a 14B-or-larger model with a 12k context works best.
- **OpenAI** or **OpenRouter**: paste an API key.

Until an endpoint is enabled, AI actions say "AI unavailable"; everything else works.

## Your data

Your library — papers included — is stored in this browser's IndexedDB. **Settings → Data** exports it as a `.zip` (one JSON file plus the original files) and imports it back; **Delete all data** wipes the browser copy. With sync on, the same data also lives in your Supabase project under your account only.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest (on Windows run from the drive-letter path, e.g. `D:\…`) |
| `npm run build` | Typecheck + production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run db:link` / `db:push` / `db:smoke` | Supabase: link a project, apply migrations, smoke-test it |

Routes: `/` (recent) · `/reading-list` · `/discover` · `/listen` · `/trash` · `/category/:id` (items, notebooks, canvases) · `/category/:id/item/:itemId` (reader, `/notes/:tab` for the panel) · `/category/:id/notebook/:id` · `/category/:id/canvas/:id`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for conventions.

## How it's built

React 19 + TypeScript, Vite 8, Tailwind 4, Radix primitives, dnd-kit, Tiptap, pdf.js, Dexie (IndexedDB) for the local store, zustand for UI state, Supabase (Postgres + Auth + Storage + Realtime) for sync. The sync engine is an outbox: local writes are captured and pushed in batches in dependency order, pulls page by `updated_at` cursor, conflicts resolve last-write-wins on the server, deletes travel as tombstones, and files download lazily on first open.

## License

[MIT](LICENSE). The app also has a [brochure](https://notekeeper-lywz.vercel.app/brochure) and a [user guide](https://notekeeper-lywz.vercel.app/guide).
