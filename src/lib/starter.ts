import { WORLD } from "../components/canvas/view";
import { addNode, createCanvas, updateCanvas } from "../db/canvases";
import { addPage, addSource, createNotebook, pagesOf, updateNotebook, updatePage } from "../db/notebooks";
import { addAttachment, createCategory, createItem, deleteItemPermanently, putFile, toggleReadingList } from "../db/repo";
import { db, type Category, type NotekeeperDB } from "../db/schema";
import { stamp } from "../sync/capture";
import { makePdf, type PdfPage } from "./minipdf";
import { randomPageColor } from "./pageColor";

export type TemplateId = "getting-started" | "literature-review" | "thesis-chapter" | "reading-group";

export interface Template {
  id: TemplateId;
  name: string;
  description: string;
  category?: Partial<Category>;
  notebook: string;
  /** [title, Tiptap HTML] */
  pages: [string, string][];
  canvas: string;
  /** Note cards as HTML, placed at offsets from the canvas's initial view centre. */
  notes: { text: string; x: number; y: number }[];
  /** The tour's welcome item: a generated PDF, put on the reading list and the canvas. */
  item?: { title: string; abstract: string; pdf: PdfPage[] };
}

const p = (s: string) => `<p>${s}</p>`;
const h = (s: string) => `<h2>${s}</h2>`;
const ul = (...xs: string[]) => `<ul>${xs.map((x) => `<li><p>${x}</p></li>`).join("")}</ul>`;
const tasks = (...xs: string[]) => `<ul data-type="taskList">${xs.map((x) => `<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>${x}</p></div></li>`).join("")}</ul>`;
const note = (title: string, body: string) => `<p><strong>${title}</strong></p><p>${body}</p>`;

const WELCOME_PDF: PdfPage[] = [
  {
    title: "Welcome to Notekeeper",
    paragraphs: [
      "Notekeeper is a research library that lives in your browser. Papers, notes and sketches stay on this device unless you choose to sync them.",
      "This short guide walks through the main parts. Read it here, highlight anything that catches your eye, and come back whenever you need a reminder.",
      "- The library: categories hold items such as papers, articles and web pages.",
      "- The reader: open an item to read its PDF, highlight passages and leave notes.",
      "- Notebooks and canvases: write pages that cite your items, or lay ideas out on a board.",
      "- AI and sync: optional extras you can switch on from Settings.",
    ],
  },
  {
    title: "The library and the reader",
    paragraphs: [
      "Every item belongs to one category. Create categories from the sidebar, drag them to reorder, and drop one onto another to nest it. Double-click a name to rename it.",
      "Add items by dropping PDF files onto a category or by pasting a link. Notekeeper reads the first pages, guesses the title, authors and year, and keeps a cover image for the card.",
      "The reader opens when you click an item. A few things to try on this very page:",
      "- Select some text to highlight it, then pick a colour from the swatches that appear.",
      "- Hold Alt and drag to capture an area of the page as an image highlight.",
      "- Click a highlight to write a comment on it.",
      "- Use the Notes button in the top bar for a side panel with your notes, highlights and the item details.",
      "Highlights are stored with the item, so they are waiting for you the next time you open it.",
    ],
  },
  {
    title: "Notebooks and canvases",
    paragraphs: [
      "A notebook is a set of pages for writing in your own words: summaries, reading logs, outlines or anything else. Pages support headings, lists, task lists and quotes.",
      "Type @ followed by a few letters to mention an item from your library. Mentions link back to the item and list it under the page's sources.",
      "A canvas is an open surface for thinking visually. Right-click a free spot to add a card:",
      "- Note cards for text.",
      "- Item cards that show a paper from the library and open it in the reader.",
      "- Images and short videos from your computer.",
      "Drag cards to move them, pull a corner to resize, and hold Space while dragging to pan the canvas.",
      "The reading list and the Listen queue, both in the sidebar, keep track of what you plan to read next and what you want read aloud.",
    ],
  },
  {
    title: "AI and sync",
    paragraphs: [
      "Notekeeper can use an AI model to summarise items, answer questions about a paper and help with your notes. Nothing is sent anywhere until you connect a model.",
      "Open Settings and choose an endpoint: a model running on your own machine, or a hosted service with your own key. The key is stored in this browser only.",
      "Once connected, look for Ask AI in the reader's side panel.",
      "Sync is optional too. Sign in from the account menu to keep your library in the cloud and open it from another browser. Items, notes, highlights and files are uploaded, and changes made elsewhere arrive while you work.",
      "Without an account everything stays on this device. You can export a backup from Settings at any time.",
    ],
  },
];

const GETTING_STARTED: Template = {
  id: "getting-started",
  name: "Getting started",
  description: "A guided tour: a sample paper, a notebook that explains each part of Notekeeper, and an ideas board.",
  category: { color: "#62cf30", description: "A quick tour of how Notekeeper works. Try each tab, then delete this category whenever you like." },
  notebook: "How Notekeeper works",
  pages: [
    [
      "Library",
      h("Your library") +
        p("Categories hold items: papers, articles, books and web pages. Each category also has its own notebooks and canvases, so everything about a topic lives in one place.") +
        h("Things to try") +
        tasks("Open the Items tab and click the welcome paper", "Drop a PDF onto this category", "Rename this category from its title") +
        h("Tips") +
        ul("Drag categories in the sidebar to reorder them; drop one onto another to nest it.", "The reading list keeps the items you plan to read next.", "Trash keeps deleted items until you empty it."),
    ],
    [
      "Reader & annotations",
      h("Reading a paper") +
        p("Click an item to open it in the reader. Select text to highlight it and pick a colour from the swatches that appear. Hold <strong>Alt</strong> and drag to capture an area of the page instead.") +
        h("Notes and comments") +
        ul("Click a highlight to comment on it.", "The Notes button in the top bar opens a side panel with your notes, highlights and item details.", "Highlights are saved with the item and show up again the next time you open it.") +
        h("Try it") +
        tasks("Highlight a sentence in the welcome paper", "Make an area highlight with Alt + drag", "Write a note in the side panel"),
    ],
    [
      "Notebooks & canvas",
      h("Notebooks") +
        p("A notebook is a set of pages like this one. Write summaries, keep a reading log or draft an argument. Type <strong>@</strong> to mention an item from your library; mentions open the item and list it under the page's sources.") +
        h("Canvas") +
        p("A canvas is a free surface for arranging ideas. Right-click a free spot to add note cards, item cards, images or videos. Drag cards to move them and pull a corner to resize.") +
        ul("Hold Space while dragging to pan; scroll to zoom.", "Item cards open the paper in the reader.", "Open the <em>Ideas board</em> canvas in this category to see a few cards already laid out."),
    ],
    [
      "AI and sync",
      h("AI") +
        p("Connect any chat-completion endpoint from <strong>Settings</strong>: a model on your own machine or a hosted one with your own key. The key stays in this browser. Once connected, Ask AI appears in the reader's side panel.") +
        h("Sync") +
        p("Sign in from the account menu to keep your library in the cloud and open it from another browser. Without an account everything stays on this device, and you can export a backup from Settings at any time.") +
        h("Next steps") +
        tasks("Set up an AI endpoint in Settings", "Export a backup", "Delete this category when you are done"),
    ],
  ],
  canvas: "Ideas board",
  notes: [
    { text: note("Welcome", "This is a note card. Double-click to edit it, drag it to move it, pull the corner to resize."), x: -390, y: -170 },
    { text: note("Add cards", "Right-click a free spot to add a note, a paper, an image or a video."), x: -110, y: -170 },
    { text: note("Item cards", "The card on the right is the welcome paper. Click its title to open it in the reader."), x: -390, y: 10 },
    { text: note("Pan and zoom", "Hold Space and drag to pan. Scroll to zoom. Everything is saved as you go."), x: -110, y: 10 },
  ],
  item: {
    title: "Welcome to Notekeeper",
    abstract: "A four-page tour of the library, the reader, notebooks, canvases, AI and sync. Open it to try highlighting and notes.",
    pdf: WELCOME_PDF,
  },
};

const LITERATURE_REVIEW: Template = {
  id: "literature-review",
  name: "Literature review",
  description: "Track a search from question to synthesis, with a map of the papers you find.",
  notebook: "Review",
  pages: [
    ["Research question", h("Research question") + p("One sentence, as precise as you can make it.") + h("Scope") + ul("Period:", "Field or venues:", "Included:", "Excluded:")],
    ["Search log", h("Search log") + p("One entry per search, so you can repeat it later.") + ul("Date - source - query - results - kept")],
    ["Themes", h("Themes") + p("Group what you read. Mention papers with @ so each theme links to its sources.") + ul("Theme 1:", "Theme 2:", "Theme 3:")],
    ["Synthesis", h("Synthesis") + p("What the field agrees on, where it disagrees, and what is still open.") + ul("Agreement:", "Tension:", "Gap:")],
  ],
  canvas: "Paper map",
  notes: [
    { text: note("Core papers", "The ones everything else builds on."), x: -405, y: -75 },
    { text: note("Supporting", "Evidence that backs the main line."), x: -125, y: -75 },
    { text: note("Contradicting", "Results that pull the other way."), x: 155, y: -75 },
  ],
};

const THESIS_CHAPTER: Template = {
  id: "thesis-chapter",
  name: "Thesis chapter",
  description: "An outline, a draft and a citation list for one chapter, plus a map of its argument.",
  notebook: "Chapter",
  pages: [
    ["Outline", h("Outline") + ul("Introduction", "Background", "Method", "Results", "Discussion") + tasks("Agree the outline with your supervisor", "Set a deadline for the first draft")],
    ["Draft", h("Draft") + p("Write here. Mention papers with @ as you cite them; they collect under sources.")],
    ["Citations", h("Citations") + p("Everything cited in this chapter, in the order it appears.") + ul("Citation 1:", "Citation 2:")],
  ],
  canvas: "Argument map",
  notes: [
    { text: note("Claim", "What this chapter argues."), x: -405, y: -75 },
    { text: note("Evidence", "Results and papers that support it."), x: -125, y: -75 },
    { text: note("Objections", "The strongest counter-arguments, and your replies."), x: 155, y: -75 },
  ],
};

const READING_GROUP: Template = {
  id: "reading-group",
  name: "Reading group",
  description: "A schedule and shared notes for a group that meets to discuss papers.",
  notebook: "Reading group",
  pages: [
    ["Schedule", h("Schedule") + p("One line per meeting: date, paper and who presents.") + ul("Week 1:", "Week 2:", "Week 3:")],
    ["Discussion notes", h("Discussion notes") + p("Questions raised, answers found and what to read next.") + tasks("Add next week's paper to the library", "Share these notes with the group")],
  ],
  canvas: "Discussion board",
  notes: [
    { text: note("Questions", "What we could not answer."), x: -405, y: -75 },
    { text: note("Takeaways", "What everyone agreed on."), x: -125, y: -75 },
    { text: note("Up next", "Papers to read before the next meeting."), x: 155, y: -75 },
  ],
};

export const TEMPLATES: Template[] = [GETTING_STARTED, LITERATURE_REVIEW, THESIS_CHAPTER, READING_GROUP];

/** The cover is decorative, and headless or test environments have no canvas to draw it on. */
async function renderCover(pdf: Blob) {
  try {
    const { closePdf, loadPdf, renderPageToBlob } = await import("./pdf");
    const doc = await loadPdf(pdf);
    try {
      return await renderPageToBlob(doc, 1, 400);
    } finally {
      void closePdf(doc);
    }
  } catch {
    return null;
  }
}

/** Creates the template's category with its notebook, canvas and (for the tour) welcome item; returns the category. */
export async function applyTemplate(id: TemplateId, d: NotekeeperDB = db) {
  const t = TEMPLATES.find((x) => x.id === id)!;
  const cat = await createCategory({ name: t.name, ...t.category }, d);
  const nb = await createNotebook(cat.id, d);
  await updateNotebook(nb.id, { title: t.notebook }, d);
  const pages = await pagesOf(nb.id, d);
  while (pages.length < t.pages.length) pages.push(await addPage(nb.id, d));
  // Pages sort by created_at, which has millisecond resolution: stamp them a millisecond apart.
  const base = Date.now();
  // The editor appends an empty paragraph after a trailing list; storing it up front means opening a page doesn't count as an edit.
  const settled = (html: string) => (html.endsWith("</p>") ? html : `${html}<p></p>`);
  for (const [i, [title, content]] of t.pages.entries()) await updatePage(pages[i].id, { title, content: settled(content), created_at: new Date(base + i).toISOString() }, d);
  const canvas = await createCanvas(cat.id, d);
  await updateCanvas(canvas.id, { name: t.canvas }, d);
  const C = WORLD / 2;
  for (const n of t.notes) await addNode(canvas.id, "note", C + n.x, C + n.y, { text: n.text }, d);
  if (t.item) {
    const item = await createItem(cat.id, { title: t.item.title, type: "Article", year: 2026, abstract: t.item.abstract, color: randomPageColor() }, d);
    const pdf = makePdf(t.item.pdf);
    await addAttachment(item.id, { file_path: await putFile(pdf, d), type: "application/pdf", title: `${t.item.title}.pdf` }, d);
    const cover = await renderCover(pdf);
    if (cover) await addAttachment(item.id, { file_path: await putFile(cover, d), type: "image/png", title: "cover" }, d);
    await toggleReadingList(item.id, d);
    await addSource(pages[0].id, item.id, d);
    await addNode(canvas.id, "item", C + 170, C - 170, { itemId: item.id }, d);
  }
  return cat;
}

/** First run: an empty library gets the tour. Returns its category id, or null when the library already had content. */
export async function seedFirstRun(d: NotekeeperDB = db) {
  const counts = await Promise.all([d.items.count(), d.notebooks.count(), d.canvases.count()]);
  if (counts.some(Boolean)) return null;
  const cat = await applyTemplate("getting-started", d);
  // stamp() is the clock rows are stamped with, so any later edit is newer than `at`.
  localStorage.setItem(OWN_STARTER, JSON.stringify({ id: cat.id, at: stamp() }));
  return cat.id;
}

/** The Getting started this device seeded on first run, and when seeding finished. */
const OWN_STARTER = "notekeeper.starter";

function ownStarter(): { id: string; at: string } | null {
  try {
    return JSON.parse(localStorage.getItem(OWN_STARTER) ?? "null");
  } catch {
    return null;
  }
}

const oldestFirst = (a: Category, b: Category) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id);

/**
 * Every new device seeds its own Getting started, so an account used on two of them would end up with two.
 * After a pull, a device removes the copy it seeded itself when an older Getting started exists and its own is
 * untouched. Only the newer copy goes, and only by the device that made it, so two devices can't both remove
 * theirs and no one's work is lost. Once the copy has been used or removed, the check stops for good.
 */
export async function dropDuplicateStarter(d: NotekeeperDB = db) {
  const own = ownStarter();
  if (!own) return false;
  const forget = () => {
    localStorage.removeItem(OWN_STARTER);
    return false;
  };
  const cat = await d.categories.get(own.id);
  if (!cat || !(await untouched(d, cat, own.at))) return forget();
  const welcome = GETTING_STARTED.item!.title;
  const older = await d.categories.filter((c) => c.name === GETTING_STARTED.name && !c.parent_category_id && oldestFirst(c, cat) < 0).toArray();
  for (const c of older) {
    if (!(await d.items.where("category_id").equals(c.id).filter((i) => i.title === welcome).first())) continue;
    await removeStarter(d, cat.id);
    forget();
    return true;
  }
  return false;
}

/** Nothing added, edited, highlighted, noted or discussed since the pack was seeded at `at`. Reading it doesn't count. */
async function untouched(d: NotekeeperDB, cat: Category, at: string) {
  const t = GETTING_STARTED;
  const edited = (r: { updated_at?: string }) => (r.updated_at ?? "") > at;
  if (edited(cat) || (await d.categories.where("parent_category_id").equals(cat.id).count()) || (await d.threads.where("category_id").equals(cat.id).count())) return false;
  const items = await d.items.where("category_id").equals(cat.id).toArray();
  if (items.length !== 1 || items[0].title !== t.item!.title) return false;
  const item = items[0].id;
  for (const tbl of [d.annotations, d.notes, d.threads]) if (await tbl.where("item_id").equals(item).count()) return false;
  const notebooks = await d.notebooks.where("category_id").equals(cat.id).toArray();
  const canvases = await d.canvases.where("category_id").equals(cat.id).toArray();
  if (notebooks.length !== 1 || canvases.length !== 1 || edited(notebooks[0]) || edited(canvases[0])) return false;
  const pages = await d.pages.where("notebook_id").equals(notebooks[0].id).toArray();
  if (pages.length !== t.pages.length || pages.some(edited)) return false;
  const pageIds = pages.map((p) => p.id);
  if ((await d.page_threads.where("page_id").anyOf(pageIds).count()) || (await d.threads.where("page_id").anyOf(pageIds).count())) return false;
  if ((await d.page_items.where("page_id").anyOf(pageIds).count()) !== 1) return false;
  const nodes = await d.canvas_nodes.where("canvas_id").equals(canvases[0].id).toArray();
  if (nodes.length !== t.notes.length + 1 || nodes.some(edited)) return false;
  return !(await d.canvas_edges.where("canvas_id").equals(canvases[0].id).count());
}

/** Deletes a starter category with its paper, notebook and canvas, as ordinary writes so the removal syncs. */
async function removeStarter(d: NotekeeperDB, id: string) {
  await d.transaction("rw", d.tables, async () => {
    for (const item of await d.items.where("category_id").equals(id).primaryKeys()) await deleteItemPermanently(item, d);
    for (const nb of await d.notebooks.where("category_id").equals(id).primaryKeys()) {
      const pages = await d.pages.where("notebook_id").equals(nb).primaryKeys();
      await d.page_items.where("page_id").anyOf(pages).delete();
      await d.pages.bulkDelete(pages);
      await d.notebooks.delete(nb);
    }
    for (const cv of await d.canvases.where("category_id").equals(id).primaryKeys()) {
      await d.canvas_edges.where("canvas_id").equals(cv).delete();
      await d.canvas_nodes.where("canvas_id").equals(cv).delete();
      await d.canvases.delete(cv);
    }
    await d.categories.delete(id);
  });
}
