import * as CM from "@radix-ui/react-context-menu";
import * as Select from "@radix-ui/react-select";
import { RiAddLine, RiApps2Fill, RiExpandUpDownLine, RiFileFill, RiLayoutGridFill, RiMenuFill, RiRestartLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { categoryAuthors, isNew } from "../../db/items";
import { createCategory } from "../../db/repo";
import type { Category, Item } from "../../db/schema";
import { useImports } from "../../lib/ingest";
import { cn } from "../../lib/util";
import { useUI } from "../../store/ui";
import { Indicator, menuContent, menuItem, menuSeparator, RightSlot } from "./ItemMenu";
import { ItemsGrid } from "./ItemsGrid";
import { useItemMeta, type ItemMeta } from "./useItemMeta";

type SortKey = "added-desc" | "added-asc" | "year-desc" | "year-asc" | "alphabetical-asc" | "alphabetical-desc" | "access-desc" | "access-asc";

const SORTS: { group: string; options: [SortKey, string][] }[] = [
  { group: "Date added", options: [["added-desc", "Recently added"], ["added-asc", "Oldest added"]] },
  { group: "Publication year", options: [["year-desc", "Year (newest)"], ["year-asc", "Year (oldest)"]] },
  { group: "Title", options: [["alphabetical-asc", "A → Z"], ["alphabetical-desc", "Z → A"]] },
  { group: "Last access", options: [["access-desc", "Recently accessed"], ["access-asc", "Oldest accessed"]] },
];

/** Cards/rows toggle and per-category sort, kept like the desktop's localStorage prefs. */
const usePrefs = create<{ rows: boolean; sort: Record<string, SortKey>; set: (p: { rows?: boolean; sort?: Record<string, SortKey> }) => void }>()(
  persist((set) => ({ rows: false, sort: {}, set: (p) => set(p) }), { name: "notekeeper.library", storage: createJSONStorage(() => localStorage) }),
);

function sortItems(items: Item[], sort: SortKey, meta?: ItemMeta) {
  const [field, dir] = sort.split("-");
  const sign = dir === "desc" ? -1 : 1;
  const access = (i: Item) => meta?.lastViewed[i.id] ?? i.created_at;
  return [...items].sort((a, b) => {
    const r =
      field === "added" ? a.created_at.localeCompare(b.created_at)
      : field === "year" ? (a.year ?? 0) - (b.year ?? 0)
      : field === "alphabetical" ? a.title.localeCompare(b.title)
      : access(a).localeCompare(access(b));
    return r * sign;
  });
}

export const HeadSep = ({ children }: { children: ReactNode }) => (
  <div className="flex w-full cursor-default items-center gap-[14px] px-2.5 py-3 text-[.9em] leading-6 font-[450] whitespace-nowrap">
    {children}
    <div className="my-5 h-px w-full flex-1 bg-bg-2" />
  </div>
);

/** The Items tab of a category: author chips, "New items", "Items" with Add + sort, and the items-area context menu. */
export function ItemsTab({ category, items }: { category: Category; items: Item[] }) {
  const navigate = useNavigate();
  const set = useUI((s) => s.set);
  const { rows, sort: sorts, set: setPrefs } = usePrefs();
  const sort = sorts[category.id] ?? "added-desc";
  const [author, setAuthor] = useState<string | null>(null);
  const authors = useLiveQuery(() => categoryAuthors(category.id), [category.id]) ?? [];
  const meta = useItemMeta(items);
  const pending = useImports((s) => s.pending[category.id] ?? 0);
  const sorted = useMemo(() => sortItems(items, sort, meta), [items, sort, meta]);
  const filtered = author ? sorted.filter((i) => meta?.authors[i.id]?.some((a) => a.id === author)) : null;
  // "New items" keeps arrival order (oldest first), like the desktop; only "Items" follows the sort select.
  const fresh = items.filter(isNew).sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <CM.Root>
      <CM.Trigger asChild>
        <div className="flex w-full flex-col">
          {authors.length > 0 && (
            <div className="relative mb-[15px] flex w-full flex-col">
              <HeadSep>Authors</HeadSep>
              <div className="flex flex-wrap gap-1.5 text-[.9em] leading-6">
                {authors.slice(0, 10).map((a) => (
                  <div
                    key={a.id}
                    onClick={() => setAuthor(author === a.id ? null : a.id)}
                    className={cn("flex cursor-pointer items-center gap-1.5 rounded-pill bg-bg-2 py-px pr-[5px] pl-[11px] text-ink-2 hover:text-ink", a.id === author && "font-medium text-ink")}
                  >
                    {a.first_name} {a.last_name}
                    <div className={cn("-mt-px flex h-[18px] w-[18px] flex-[0_0_18px] items-center justify-center rounded-pill bg-bg text-[.8em] leading-[18px] font-medium opacity-80", a.id === author && "bg-primary text-white")}>{a.item_count}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {!filtered && (fresh.length > 0 || pending > 0) && (
            <>
              <HeadSep>New items ({fresh.length})</HeadSep>
              <ItemsGrid items={fresh} meta={meta} rows={rows} skeletons={pending} />
            </>
          )}
          <HeadSep>
            {filtered ? (
              `Filtered items (${filtered.length})`
            ) : (
              <>
                Items ({items.length})
                <button type="button" onClick={() => set({ addItemFor: category.id })} className="t12 flex items-center gap-[5px] rounded-pill border border-bg-2 py-[7px] pr-3 pl-[11px] leading-none hover:bg-bg-2">
                  <RiAddLine className="-mt-px h-[11px] w-[11px]" /> Add
                </button>
                <div className="-ml-[5px]">
                  <SortSelect value={sort} onChange={(v) => setPrefs({ sort: { ...sorts, [category.id]: v } })} />
                </div>
              </>
            )}
          </HeadSep>
          <ItemsGrid items={filtered ?? sorted.filter((i) => !isNew(i))} meta={meta} rows={rows} />
        </div>
      </CM.Trigger>
      <CM.Portal>
        <CM.Content className={menuContent}>
          <CM.Item className={menuItem} onSelect={() => set({ addItemFor: category.id })}>
            <Indicator><RiFileFill style={{ height: 15 }} /></Indicator>Add to<span className="mx-[.3em] text-ink-2">{category.name}</span>
          </CM.Item>
          <CM.Item className={menuItem} onSelect={async () => navigate(`/category/${(await createCategory()).id}`)}>
            <Indicator><RiApps2Fill /></Indicator>New category
          </CM.Item>
          <CM.Separator className={menuSeparator} />
          <CM.Item className={menuItem} onSelect={() => setPrefs({ rows: !rows })}>
            <Indicator>{rows ? <RiLayoutGridFill /> : <RiMenuFill />}</Indicator>{rows ? "Show items as cards" : "List items in rows"}
          </CM.Item>
          <CM.Item className={menuItem} onSelect={() => location.reload()}>
            <Indicator><RiRestartLine /></Indicator>Refresh<RightSlot />
          </CM.Item>
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}

function SortSelect({ value, onChange }: { value: SortKey; onChange: (v: SortKey) => void }) {
  return (
    <Select.Root value={value} onValueChange={(v) => onChange(v as SortKey)}>
      <Select.Trigger aria-label="Sort items" className="t12 inline-flex max-w-[200px] cursor-pointer items-center justify-center gap-[5px] rounded-pill border border-bg-2 py-[7px] pr-3 pl-[11px] leading-none whitespace-nowrap text-ink outline-none hover:bg-bg-2 focus-visible:shadow-[0_0_0_2px_var(--primary-color)]">
        <RiExpandUpDownLine className="-mt-px h-3 w-3" />
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" side="top" sideOffset={8} className="z-[150] min-w-[160px] overflow-hidden rounded-xl border border-line bg-bg shadow-[0_10px_38px_-10px_rgba(22,23,24,.35),0_10px_20px_-15px_rgba(22,23,24,.2)]">
          <Select.Viewport className="p-[5px]">
            {SORTS.map((g, gi) => (
              <Select.Group key={g.group}>
                {gi > 0 && <Select.Separator className="mx-2 my-[5px] h-px bg-bg-2" />}
                <Select.Label className="px-2 py-[3px] text-[.75em] font-medium tracking-[.025em] uppercase">{g.group}</Select.Label>
                {g.options.map(([v, label]) => (
                  <Select.Item key={v} value={v} className="t12 relative flex h-[26px] cursor-pointer items-center rounded-[7px] px-2 text-[.85em] leading-none text-ink-2 outline-none select-none data-[highlighted]:bg-bg-2 data-[highlighted]:text-ink data-[state=checked]:bg-primary data-[state=checked]:text-bg">
                    <Select.ItemText>{label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Group>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
