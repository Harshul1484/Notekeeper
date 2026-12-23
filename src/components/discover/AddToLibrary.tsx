import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { RiAddLine, RiArrowRightUpLine, RiLoader4Line } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useNavigate } from "react-router";
import { addAttachment, createItem, putFile } from "../../db/repo";
import { db, type Item } from "../../db/schema";
import type { Work } from "../../lib/openalex";
import { uid } from "../../lib/util";
import { toast } from "../../store/ui";
import { menuContentClass, menuItemClass } from "../ui/menu";
import { Tooltip } from "../ui/Tooltip";

/** Creates a library item from an OpenAlex work; stores the OA PDF when the browser can fetch it, else keeps a link-only item. */
export async function importWork(w: Work, categoryId: string) {
  const item = await createItem(categoryId, {
    title: w.title,
    year: w.year,
    date: w.date,
    abstract: w.abstract,
    link: w.url,
    doi: w.doi,
    publisher: w.venue,
    type: w.pdfUrl ? "Research Paper" : "Webpage",
  });
  for (const name of w.authors) {
    const parts = name.trim().split(/\s+/);
    const author = { id: uid(), first_name: parts.length > 1 ? parts.slice(0, -1).join(" ") : "", last_name: parts[parts.length - 1] ?? "", link: null, bio: null };
    await db.authors.add(author);
    await db.items_authors.add({ item_id: item.id, author_id: author.id });
  }
  if (w.pdfUrl) {
    try {
      const res = await fetch(w.pdfUrl);
      const blob = await res.blob();
      if (!res.ok || !/pdf/i.test(blob.type)) throw new Error(`not a PDF (${res.status} ${blob.type})`);
      const file_path = await putFile(new Blob([blob], { type: "application/pdf" }));
      await addAttachment(item.id, { file_path, url: w.pdfUrl, type: "application/pdf", title: w.title });
    } catch {
      // Publisher blocks cross-origin fetches: keep a link-only attachment the reader can open.
      await addAttachment(item.id, { url: w.pdfUrl, type: "application/pdf", title: w.title });
    }
  }
  return item;
}

/** Round "+" that picks a category; turns into an arrow once the work is in the library. */
export function AddToLibrary({ work }: { work: Work }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const categories = useLiveQuery(() => db.categories.orderBy("position").toArray(), []) ?? [];
  const existing = useLiveQuery(() => db.items.filter((i) => !i.deleted_at && (i.title === work.title || (!!w.doi && i.doi === w.doi))).first(), [work.title, work.doi]);
  const w = work;
  const round = "t12 inline-flex h-[26px] w-[26px] items-center justify-center overflow-hidden rounded-pill border-2 border-line text-ink-2 hover:border-primary";

  const add = async (categoryId: string) => {
    setBusy(true);
    try {
      const item = await importWork(w, categoryId);
      toast({ type: "success", title: "Added item", text: item.title });
    } catch (e) {
      toast({ type: "failed", title: "Failed to add item", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (existing) return <AddedMark item={existing} onOpen={() => navigate(`/category/${existing.category_id}/item/${existing.id}`)} />;
  if (busy) return <span className={round}><RiLoader4Line className="h-[14px] w-[14px] animate-spin" /></span>;
  return (
    <DropdownMenu.Root>
      <Tooltip label="Add to library">
        <DropdownMenu.Trigger asChild>
          <button type="button" aria-label="Add to library" className={round}>
            <RiAddLine className="h-[14px] w-[14px]" />
          </button>
        </DropdownMenu.Trigger>
      </Tooltip>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="left" sideOffset={5} collisionPadding={40} className={menuContentClass}>
          {categories.map((c) => (
            <DropdownMenu.Item key={c.id} onSelect={() => void add(c.id)} className={menuItemClass}>
              <span className="h-[10px] w-[10px] rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function AddedMark({ item, onOpen }: { item: Item; onOpen: () => void }) {
  return (
    <Tooltip label="Already in library - click to view">
      <button type="button" onClick={onOpen} aria-label={`Open ${item.title}`} className="t12 inline-flex h-[26px] w-[26px] items-center justify-center rounded-pill border-2 border-line text-ink-2 hover:border-primary">
        <RiArrowRightUpLine className="h-[11px] w-[11px] opacity-50" />
      </button>
    </Tooltip>
  );
}
