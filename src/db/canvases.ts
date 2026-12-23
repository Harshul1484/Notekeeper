import { now, uid } from "../lib/util";
import { db, type Canvas, type CanvasNode, type NotekeeperDB } from "./schema";

/** Default card sizes, as measured on the desktop. */
export const NODE_SIZE: Record<CanvasNode["type"], { width: number; height: number }> = {
  note: { width: 250, height: 150 },
  item: { width: 220, height: 345 },
  text: { width: 250, height: 150 },
  image: { width: 250, height: 150 }, video: { width: 250, height: 150 },
};

export const canvasesIn = (categoryId: string, d: NotekeeperDB = db) =>
  d.canvases.where("category_id").equals(categoryId).reverse().sortBy("created_at");

export const nodesOf = (canvasId: string, d: NotekeeperDB = db) => d.canvas_nodes.where("canvas_id").equals(canvasId).sortBy("created_at");

export async function createCanvas(categoryId: string, d: NotekeeperDB = db) {
  const canvas: Canvas = { id: uid(), name: "New canvas", description: null, category_id: categoryId, created_at: now(), updated_at: now() };
  await d.canvases.add(canvas);
  return canvas;
}

export const updateCanvas = (id: string, patch: Partial<Canvas>, d: NotekeeperDB = db) => d.canvases.update(id, { ...patch, updated_at: now() });

export async function addNode(canvasId: string, type: CanvasNode["type"], x: number, y: number, content: CanvasNode["content"] = {}, d: NotekeeperDB = db) {
  const node: CanvasNode = { id: uid(), canvas_id: canvasId, type, x, y, ...NODE_SIZE[type], color: null, content, created_at: now(), updated_at: now() };
  await d.canvas_nodes.add(node);
  await d.canvases.update(canvasId, { updated_at: now() });
  return node;
}

export const updateNode = (id: string, patch: Partial<CanvasNode>, d: NotekeeperDB = db) => d.canvas_nodes.update(id, { ...patch, updated_at: now() });

export async function deleteNode(id: string, d: NotekeeperDB = db) {
  await d.transaction("rw", d.canvas_nodes, d.canvas_edges, d.files, async () => {
    const node = await d.canvas_nodes.get(id);
    if (node?.content.src) await d.files.delete(node.content.src);
    await d.canvas_edges.filter((e) => e.from_node === id || e.to_node === id).delete();
    await d.canvas_nodes.delete(id);
  });
}
