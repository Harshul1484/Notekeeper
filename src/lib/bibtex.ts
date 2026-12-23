import type { Author, Item } from "../db/schema";

const STOP = new Set(["the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "is", "was", "are", "were"]);

const esc = (v: unknown) =>
  v
    ? String(v)
        .replace(/\\/g, "\\textbackslash ")
        .replace(/([%$&#_{}])/g, "\\$1")
        .replace(/~/g, "\\textasciitilde ")
        .replace(/\^/g, "\\textasciicircum ")
        .replace(/"/g, "''")
        .replace(/\n\n+/g, "\n\n")
        .replace(/\r?\n/g, " ")
    : "";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

/** `<first author surname><year><first significant title word>`, e.g. vaswani2017attention. */
export function bibtexKey(item: Pick<Item, "title" | "year">, authors: Author[]) {
  let key = authors[0] ? slug(authors[0].last_name || authors[0].first_name || "") || "unknown" : "unknown";
  if (item.year) key += item.year;
  if (item.title) {
    const words = item.title.split(/\s+/);
    const word = words.find((w) => {
      const o = w.toLowerCase().replace(/[^a-z]/g, "");
      return o.length > 3 && !STOP.has(o);
    }) ?? words.find((w) => w.length > 0);
    if (word) key += slug(word).slice(0, 15);
  }
  return key || "unknown";
}

export function bibtexType(type: string | null | undefined) {
  const t = (type ?? "").toLowerCase();
  if (t.includes("conference") || t.includes("proceeding")) return "inproceedings";
  if (t.includes("book")) return "book";
  if (t.includes("thesis") || t.includes("dissertation")) return "phdthesis";
  if (t.includes("tech") || t.includes("report")) return "techreport";
  return "article";
}

export function bibtex(item: Item, authors: Author[]) {
  const type = bibtexType(item.type);
  const f: string[] = [];
  if (item.title) f.push(`  title={{${esc(item.title)}}}`);
  const names = authors
    .map((a) => (a.first_name && a.last_name ? `${a.last_name}, ${a.first_name}` : `${a.first_name ?? ""}${a.last_name ?? ""}`.trim()))
    .filter(Boolean)
    .join(" and ");
  if (names) f.push(`  author={${esc(names)}}`);
  if (item.catalogue) f.push(`  ${type === "inproceedings" ? "booktitle" : "journal"}={{${esc(item.catalogue)}}}`);
  if (item.year) f.push(`  year={${item.year}}`);
  if (item.issue) f.push(`  volume={${esc(item.issue)}}`);
  if (item.pages) f.push(`  pages={${esc(String(item.pages).replace(/\s*-\s*/g, "--"))}}`);
  if (item.doi) f.push(`  doi={${esc(item.doi)}}`);
  if (item.publisher) f.push(`  publisher={{${esc(item.publisher)}}}`);
  if (item.series) f.push(`  series={{${esc(item.series)}}}`);
  if (item.isbn) f.push(`  isbn={${esc(item.isbn)}}`);
  if (item.link) f.push(`  url={${esc(item.link)}}`);
  if (item.abstract) f.push(`  abstract={{${esc(item.abstract)}}}`);
  let out = `@${type}{${bibtexKey(item, authors)}`;
  if (f.length) out += ",\n" + f.join(",\n");
  return out + "\n}\n";
}
