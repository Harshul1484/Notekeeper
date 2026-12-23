import Dexie, { type EntityTable, type Table } from "dexie";
import { now, uid } from "../lib/util";
import { capture, markRemote, type OutboxRow } from "../sync/capture";

/**
 * Library tables (names, columns and id shape are stable: backups import across versions).
 * `updated_at` is stamped on every write by the sync capture middleware; it is optional only on the
 * types whose constructors predate it.
 */
export interface Category {
  id: string;
  name: string;
  description: string | null;
  color: string;
  count: number;
  position: number;
  created_at: string | null;
  parent_category_id: string | null;
  updated_at?: string;
}

export type ItemType = "Research Paper" | "Webpage" | "Book" | "Article" | "Thesis" | "Report" | "Other";

export interface Item {
  id: string;
  year: number | null;
  type: ItemType;
  color: string | null;
  title: string;
  date: string | null;
  link: string | null;
  doi: string | null;
  isbn: string | null;
  abstract: string | null;
  ai_summary: string | null;
  publisher: string | null;
  catalogue: string | null;
  issue: string | null;
  pages: string | null;
  keywords: string | null;
  series: string | null;
  category_id: string;
  views: number;
  deleted_at: string | null;
  created_at: string;
  time_spent: number;
  progress: number;
  audio_summary: number;
  updated_at?: string;
}

export interface Author { id: string; first_name: string; last_name: string; link: string | null; bio: string | null; updated_at?: string }
export interface ItemAuthor { item_id: string; author_id: string; updated_at?: string }

export interface Attachment {
  id: string;
  item_id: string;
  /** Key into `files` for stored blobs; empty for link-only attachments. */
  file_path: string;
  url: string;
  type: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnnotationRect { x: number; y: number; w: number; h: number }
export interface AnnotationPosition { page: number; rects: AnnotationRect[]; bounding: AnnotationRect }
export interface Annotation {
  id: string;
  type: "highlight" | "area";
  comment: string | null;
  content: { text?: string; image?: string };
  position: AnnotationPosition;
  item_id: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  is_ai: boolean;
  parent_id: string | null;
  annotation_id: string;
  prompt: string | null;
  content: { text: string };
  created_at: string;
  updated_at: string;
}

export interface Note { id: string; item_id: string; content: string; content_summary: string | null; created_at: string; updated_at: string }
export interface Notebook { id: string; title: string; description: string | null; category_id: string; created_at: string; updated_at: string }
export interface Page { id: string; notebook_id: string; title: string; content: string; created_at: string; updated_at: string }
export interface PageItem { id: string; page_id: string; item_id: string; updated_at?: string }
export interface PageThread { id: string; page_id: string; thread_id: string; updated_at?: string }
export interface Thread { id: string; title: string | null; category_id: string | null; item_id: string | null; page_id: string | null; created_at: string; updated_at: string }
export interface Message { id: string; thread_id: string; is_ai: boolean; content: string; created_at: string; updated_at?: string }
export interface Canvas { id: string; name: string; description: string | null; category_id: string; created_at: string; updated_at: string }
export type CanvasSide = "top" | "right" | "bottom" | "left";
export interface CanvasNode {
  id: string;
  canvas_id: string;
  type: "item" | "note" | "text" | "image" | "video";
  x: number;
  y: number;
  width: number;
  height: number;
  color: string | null;
  content: { itemId?: string; text?: string; src?: string };
  created_at: string;
  updated_at: string;
}
export interface CanvasEdge {
  id: string;
  canvas_id: string;
  from_node: string;
  from_side: CanvasSide;
  from_end: "none" | "arrow";
  to_node: string;
  to_side: CanvasSide;
  to_end: "none" | "arrow";
  color: string | null;
  label: string | null;
  created_at: string;
  updated_at: string;
}
export interface ReadingListEntry { item_id: string; list_order: number; notes: string | null; added_at: string; finished_at: string | null; deadline_at: string | null; updated_at?: string }
export interface PlaylistEntry { item_id: string; queue_order: number; play_progress: number; added_at: string; played_at: string | null; updated_at?: string }
export interface Recent { id: string; item_id: string; position: number; viewed_at: string; updated_at?: string }
export interface StoredFile { id: string; blob: Blob; type: string; size: number; updated_at?: string }

/** Local-only sync bookkeeping: pending pushes, and cursors keyed by name. */
export interface SyncState { key: string; value: unknown }

export const STORES = {
  categories: "id, parent_category_id, position",
  items: "id, category_id, deleted_at, created_at",
  authors: "id",
  items_authors: "[item_id+author_id], item_id, author_id",
  attachments: "id, item_id",
  annotations: "id, item_id",
  comments: "id, annotation_id, parent_id",
  notes: "id, item_id",
  notebooks: "id, category_id",
  pages: "id, notebook_id",
  page_items: "id, page_id, item_id",
  page_threads: "id, page_id, thread_id",
  threads: "id, category_id, item_id, page_id",
  messages: "id, thread_id",
  canvases: "id, category_id",
  canvas_nodes: "id, canvas_id",
  canvas_edges: "id, canvas_id",
  reading_list: "item_id, list_order",
  playlist: "item_id, queue_order",
  recents: "id, item_id, viewed_at",
  files: "id",
};

/** Tables that gained `updated_at` in version 2. */
const STAMPED_IN_V2 = ["categories", "items", "authors", "items_authors", "page_items", "page_threads", "messages", "reading_list", "playlist", "recents", "files"];

export class NotekeeperDB extends Dexie {
  categories!: EntityTable<Category, "id">;
  items!: EntityTable<Item, "id">;
  authors!: EntityTable<Author, "id">;
  items_authors!: Table<ItemAuthor, [string, string]>;
  attachments!: EntityTable<Attachment, "id">;
  annotations!: EntityTable<Annotation, "id">;
  comments!: EntityTable<Comment, "id">;
  notes!: EntityTable<Note, "id">;
  notebooks!: EntityTable<Notebook, "id">;
  pages!: EntityTable<Page, "id">;
  page_items!: EntityTable<PageItem, "id">;
  page_threads!: EntityTable<PageThread, "id">;
  threads!: EntityTable<Thread, "id">;
  messages!: EntityTable<Message, "id">;
  canvases!: EntityTable<Canvas, "id">;
  canvas_nodes!: EntityTable<CanvasNode, "id">;
  canvas_edges!: EntityTable<CanvasEdge, "id">;
  reading_list!: EntityTable<ReadingListEntry, "item_id">;
  playlist!: EntityTable<PlaylistEntry, "item_id">;
  recents!: EntityTable<Recent, "id">;
  files!: EntityTable<StoredFile, "id">;
  outbox!: Table<OutboxRow, [string, string]>;
  sync_state!: Table<SyncState, string>;

  constructor(name = "notekeeper") {
    super(name);
    this.use(capture);
    this.version(1).stores(STORES);
    this.version(2)
      .stores({ outbox: "[table+id], table", sync_state: "key" })
      .upgrade((tx) => {
        markRemote(tx);
        const at = now();
        return Promise.all(STAMPED_IN_V2.map((t) => tx.table(t).toCollection().modify((r) => { r.updated_at ??= at; }))).then(() => undefined);
      });
    this.on("populate", () => {
      void this.categories.add(uncategorized());
    });
  }
}

export const UNCATEGORIZED_NAME = "Uncategorized";

export const uncategorized = (): Category => ({
  id: uid(),
  name: UNCATEGORIZED_NAME,
  description: "Default category for items that are not categorized.",
  color: "#888",
  count: 0,
  position: 0,
  created_at: now(),
  parent_category_id: null,
});

export const db = new NotekeeperDB();

/** Every table, in an order safe for export/import. */
export const TABLE_NAMES = [
  "categories", "items", "authors", "items_authors", "attachments", "annotations", "comments", "notes",
  "notebooks", "pages", "page_items", "page_threads", "threads", "messages", "canvases", "canvas_nodes",
  "canvas_edges", "reading_list", "playlist", "recents",
] as const;
