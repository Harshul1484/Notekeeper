import { aiAvailable, chat } from "./ai";
import { db } from "../db/schema";
import { getFile } from "../db/repo";
import { addToListenQueue } from "../db/playlist";
import { dismissToast, toast } from "../store/ui";

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
export const nextSpeed = (s: number) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length];

/** Seconds a text takes to read aloud at ~150 words/min, scaled by the playback rate. */
export const estimateDuration = (text: string, rate = 1) => text.split(/\s+/).filter(Boolean).length / (2.5 * rate);

export const formatTime = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/** `n` bar heights in 0–1, seeded by a string so a track always draws the same waveform. */
export function waveform(seed: string, n = 80) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    h = (Math.imul(h, 1103515245) + 12345) | 0;
    const r = ((h >>> 8) & 0xffff) / 0xffff;
    out.push(0.2 + r * 0.8 * (0.5 + 0.5 * Math.sin((Math.PI * i) / n)));
  }
  return out;
}

/** Writes a ~300-word spoken summary into `items.ai_summary` with the user's AI, then queues the item. */
export async function generateAudioSummary(itemId: string) {
  if (!aiAvailable()) {
    toast({ type: "failed", title: "AI unavailable", text: "Please try again later" });
    return false;
  }
  const item = await db.items.get(itemId);
  if (!item) return false;
  const tid = toast({ type: "waiting", title: "Generating audio summary", text: item.title, sticky: true });
  try {
    const links = await db.items_authors.where("item_id").equals(itemId).toArray();
    const authors = (await db.authors.bulkGet(links.map((l) => l.author_id)))
      .filter((a) => !!a)
      .map((a) => `${a.first_name} ${a.last_name}`.trim());
    const excerpt = await pdfExcerpt(itemId);
    const text = await chat([
      {
        role: "system",
        content: "You write spoken-word summaries of research for someone listening, not reading. Plain flowing prose of about 300 words: no headings, lists, citations or markdown.",
      },
      {
        role: "user",
        content: [
          `Summarize this work for listening.`,
          `Title: ${item.title}`,
          authors.length ? `Authors: ${authors.join(", ")}` : "",
          item.year ? `Year: ${item.year}` : "",
          item.abstract ? `Abstract: ${item.abstract}` : "",
          excerpt ? `Opening pages:\n${excerpt}` : "",
          !item.abstract && !excerpt ? "No text is available; say so and summarize what the title suggests." : "",
        ].filter(Boolean).join("\n"),
      },
    ]);
    await db.items.update(itemId, { ai_summary: text.trim(), audio_summary: 1 });
    await addToListenQueue(itemId);
    return true;
  } catch (e) {
    toast({ type: "failed", title: "Failed to generate audio summary", text: (e as Error).message });
    return false;
  } finally {
    dismissToast(tid);
  }
}

/** First two pages of the item's PDF, if it has one stored. */
async function pdfExcerpt(itemId: string) {
  const att = await db.attachments.where("item_id").equals(itemId).filter((a) => a.type === "application/pdf" && !!a.file_path).first();
  const file = att && (await getFile(att.file_path));
  if (!file) return "";
  const { loadPdf, firstPagesText } = await import("./pdf");
  return (await firstPagesText(await loadPdf(file.blob), 2)).slice(0, 6000);
}
