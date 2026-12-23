import type { Item } from "../../db/schema";
import type { ChatMessage } from "../../lib/ai";

export const TEMPLATES = ["Summary", "Key findings", "Critique", "Study notes"] as const;
export type Template = (typeof TEMPLATES)[number];

const ASKS: Record<Template, string> = {
  Summary: "Write a concise summary of this work: its question, approach, main results and why they matter.",
  "Key findings": "List the key findings of this work as bullet points, each with the evidence behind it.",
  Critique: "Critically assess this work: strengths, weaknesses, questionable assumptions and open questions.",
  "Study notes": "Write study notes for this work: key concepts and definitions, the method, the results, and a few questions to test understanding.",
};

/** Chat messages for a "Create summary with AI" run from what we know about the item (+ the opening pages of its PDF). */
export function buildSummaryPrompt(template: Template, item: Pick<Item, "title" | "abstract" | "year">, pdfText = ""): ChatMessage[] {
  const facts = [`Title: ${item.title}`, item.year && `Year: ${item.year}`, item.abstract && `Abstract: ${item.abstract}`, pdfText && `Opening pages:\n${pdfText.slice(0, 12000)}`]
    .filter(Boolean)
    .join("\n\n");
  return [
    { role: "system", content: "You are a research assistant writing notes for a scholar. Answer in Markdown with short headings and bullet points; no preamble." },
    { role: "user", content: `${ASKS[template]}\n\n${facts}` },
  ];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "23 Dec 2026, 9:36 pm" — the comment timestamp format. */
export function formatStamp(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/(^|[^*\w])\*([^*]+)\*/g, "$1<em>$2</em>");

/** Tiny Markdown → HTML for generated notes: headings, bullet/numbered lists, paragraphs, bold/italic/code. */
export function mdToHtml(md: string) {
  const out: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | null = null;
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li><p>${i}</p></li>`).join("")}</${list.tag}>`);
    para = [];
    list = null;
  };
  for (const raw of md.replace(/<think>[\s\S]*?<\/think>/g, "").split("\n")) {
    const line = raw.trim();
    const heading = line.match(/^(#{1,3})\s+(.*)/);
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const numbered = line.match(/^\d+[.)]\s+(.*)/);
    if (!line) flush();
    else if (heading) {
      flush();
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
    } else if (bullet || numbered) {
      const tag = bullet ? "ul" : "ol";
      if (para.length || (list && list.tag !== tag)) flush();
      (list ??= { tag, items: [] }).items.push(inline((bullet ?? numbered)![1]));
    } else {
      if (list) flush();
      para.push(line);
    }
  }
  flush();
  return out.join("");
}
