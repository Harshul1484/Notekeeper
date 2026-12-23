import { addAttachment, createItem, getUncategorized, putFile } from "../db/repo";

/**
 * Dev-only: adds a PDF item from a URL so the reader has something to open.
 * From the browser console in Vite dev:
 *   const { seedPdf } = await import("/src/dev/seed.ts"); await seedPdf("https://arxiv.org/pdf/1304.0445")
 * Returns { categoryId, itemId }.
 */
export async function seedPdf(url: string, title = "Seeded PDF") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch failed ${res.status}`);
  const blob = new Blob([await res.arrayBuffer()], { type: "application/pdf" });
  const cat = await getUncategorized();
  const item = await createItem(cat.id, { title, color: "grey", year: 2013 });
  const fileId = await putFile(blob);
  await addAttachment(item.id, { file_path: fileId, type: "application/pdf", title });
  return { categoryId: cat.id, itemId: item.id };
}
