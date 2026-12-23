import * as CM from "@radix-ui/react-context-menu";
import {
  RiApps2Fill, RiArrowRightSLine, RiDeleteBinFill, RiEyeCloseLine, RiFileCopy2Fill, RiFileFill, RiGlassesLine, RiPlayFill, RiQuestionAnswerFill, RiRefreshLine, RiVoiceprintFill,
} from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { addToReadingList, flattenCategories, itemAuthors, markAsUnread, moveItem, removeFromReadingList } from "../../db/items";
import { addToListenQueue, removeFromListenQueue } from "../../db/playlist";
import { trashItem } from "../../db/repo";
import { db, type Item } from "../../db/schema";
import { bibtex } from "../../lib/bibtex";
import { regenerateMetadata } from "../../lib/ingest";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";

// Context-menu styling measured from the desktop app (shared by the item menu and the items-area menu).
export const menuContent =
  "z-[9999] max-h-[600px] min-w-[220px] overflow-x-hidden overflow-y-auto rounded-xl border border-line bg-card p-[5px] shadow-[0_10px_38px_-10px_rgba(22,23,24,.35),0_10px_20px_-15px_rgba(22,23,24,.2)] outline-none";
export const menuItem =
  "t12 relative flex h-7 cursor-pointer items-center rounded-[7px] pr-[5px] pl-[27px] text-[13px] leading-none font-[450] text-ink outline-none select-none data-[highlighted]:bg-bg-3 data-[state=open]:bg-bg-2 data-[disabled]:pointer-events-none data-[disabled]:opacity-40";
export const menuSeparator = "m-[5px] h-px bg-[rgba(129,88,7,.13)]";
export const Indicator = ({ children }: { children: ReactNode }) => (
  <div className="absolute left-[3px] inline-flex w-5 items-center justify-center [&>svg]:h-3.5 [&>svg]:w-3.5">{children}</div>
);
export const RightSlot = ({ children }: { children?: ReactNode }) => <div className="ml-auto pl-5 text-ink-2 [&>svg]:-mt-px [&>svg]:h-[11px] [&>svg]:w-[11px]">{children}</div>;

export async function copyBibtex(item: Item) {
  try {
    await navigator.clipboard.writeText(bibtex(item, await itemAuthors(item.id)));
    toast({ type: "success", title: "BibTeX copied", text: "Citation copied to clipboard" });
  } catch {
    toast({ type: "failed", title: "Failed to copy", text: "Could not copy BibTeX to clipboard" });
  }
}

export const itemRoute = (item: Item) => `/category/${item.category_id}/item/${item.id}`;

/** The item context menu of rows, reading-list rows and trash cards (cards in grids have the items-area menu instead). */
export function ItemMenu({ item, children }: { item: Item; children: ReactNode }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const state = useLiveQuery(
    async () => (open ? { reading: !!(await db.reading_list.get(item.id)), queued: !!(await db.playlist.get(item.id)), cats: flattenCategories(await db.categories.toArray()) } : undefined),
    [open, item.id],
  );
  return (
    <CM.Root onOpenChange={setOpen}>
      {/* Rows sit inside the items-area context menu; keep that one from opening too. */}
      <CM.Trigger asChild onContextMenu={(e) => e.stopPropagation()}>
        {children}
      </CM.Trigger>
      <CM.Portal>
        <CM.Content className={menuContent}>
          <CM.Item className={menuItem} onSelect={() => navigate(itemRoute(item))}>
            <Indicator><RiFileFill /></Indicator>Open item<RightSlot />
          </CM.Item>
          <CM.Item className={menuItem} onSelect={() => navigate(`${itemRoute(item)}/notes/note`)}>
            <Indicator><RiQuestionAnswerFill /></Indicator>Open item notes
          </CM.Item>
          <CM.Separator className={menuSeparator} />
          <CM.Item className={menuItem} onSelect={() => void copyBibtex(item)}>
            <Indicator><RiFileCopy2Fill /></Indicator>Copy BibTeX
          </CM.Item>
          <CM.Separator className={menuSeparator} />
          {item.audio_summary ? (
            <>
              <CM.Item className={menuItem} onSelect={() => navigate("/listen")}>
                <Indicator><RiPlayFill /></Indicator>Play audio summary
              </CM.Item>
              <CM.Item className={menuItem} onSelect={() => void (state?.queued ? removeFromListenQueue(item.id) : addToListenQueue(item.id))}>
                <Indicator><RiVoiceprintFill /></Indicator>{state?.queued ? "Remove from" : "Add to"} listen queue
              </CM.Item>
            </>
          ) : (
            <CM.Item className={menuItem} onSelect={() => void addToListenQueue(item.id)}>
              <Indicator><RiVoiceprintFill /></Indicator>Generate audio summary
            </CM.Item>
          )}
          <CM.Item className={menuItem} onSelect={() => void (state?.reading ? removeFromReadingList(item.id) : addToReadingList(item.id))}>
            <Indicator><RiGlassesLine /></Indicator>{state?.reading ? "Remove from" : "Add to"} reading list
          </CM.Item>
          <CM.Item className={menuItem} onSelect={() => void markAsUnread(item.id)}>
            <Indicator><RiEyeCloseLine /></Indicator>Mark as unread
          </CM.Item>
          <CM.Separator className={menuSeparator} />
          <CM.Sub>
            <CM.SubTrigger className={menuItem}>
              <Indicator><RiApps2Fill /></Indicator>Move to category<RightSlot><RiArrowRightSLine /></RightSlot>
            </CM.SubTrigger>
            <CM.Portal>
              <CM.SubContent className={menuContent} sideOffset={4}>
                {state?.cats.map(({ cat, depth }) => (
                  <CM.Item key={cat.id} className={cn(menuItem, depth > 0 && "pl-10")} disabled={cat.id === item.category_id} onSelect={() => void moveItem(item.id, cat.id)}>
                    <Indicator><div className="h-3 w-3 rounded-full" style={{ background: cat.color }} /></Indicator>{cat.name}
                  </CM.Item>
                ))}
              </CM.SubContent>
            </CM.Portal>
          </CM.Sub>
          <CM.Item className={menuItem} onSelect={() => void regenerateMetadata(item)}>
            <Indicator><RiRefreshLine /></Indicator>Regenerate metadata
          </CM.Item>
          <CM.Separator className={menuSeparator} />
          <CM.Item className={menuItem} onSelect={() => void trashItem(item.id)}>
            <Indicator><RiDeleteBinFill /></Indicator>Move to trash
          </CM.Item>
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}
