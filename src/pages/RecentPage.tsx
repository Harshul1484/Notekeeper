import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/schema";
import { useUI } from "../store/ui";
import { getUncategorized } from "../db/repo";
import { Logo } from "../components/ui/Logo";
import { ItemsGrid } from "../components/library/ItemsGrid";

/** `/` — the hero card plus the most recently opened items. */
export function RecentPage() {
  const set = useUI((s) => s.set);
  // Desktop: every item, newest activity first (COALESCE(viewed_at, created_at) DESC LIMIT 100).
  const recents = useLiveQuery(async () => {
    const [items, recents] = await Promise.all([db.items.filter((i) => !i.deleted_at).toArray(), db.recents.toArray()]);
    const viewed = new Map<string, string>();
    for (const r of recents) if (!viewed.has(r.item_id) || viewed.get(r.item_id)! < r.viewed_at) viewed.set(r.item_id, r.viewed_at);
    const key = (i: (typeof items)[number]) => viewed.get(i.id) ?? i.created_at;
    return items.sort((a, b) => key(b).localeCompare(key(a))).slice(0, 100);
  }, []);

  if (recents === undefined) return null;
  if (recents.length > 0) {
    return (
      <div className="h-full w-full">
        <ItemsGrid items={recents} />
      </div>
    );
  }
  return (
    <div className="h-full w-full">
      <div className="dotgrid flex items-center justify-center rounded-[17px] px-6 pb-2.5">
        <div className="zigzag-mask hero-art relative mb-[22px] flex h-[700px] w-[500px] flex-col items-center justify-between gap-4 overflow-hidden p-7 text-center">
          <div className="flex w-full items-start justify-between">
            <div className="text-[15px] font-medium text-white">Notekeeper</div>
            <Logo className="mb-[15px] h-[22px] w-[22px] rounded-[5px]" />
          </div>
          <div className="mb-10 flex flex-col items-center">
            <div className="max-w-[390px] text-center font-serif text-[2em] leading-[1.25] font-normal text-white">
              Somewhere, something incredible is waiting to be known.
              <b className="mt-3 block font-sans text-[.85rem] font-normal uppercase opacity-80">– Carl Sagan</b>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={async () => set({ addItemFor: (await getUncategorized()).id })}
              className="mb-[30px] inline-flex items-center justify-center gap-2.5 rounded-pill bg-primary px-[17px] py-1 text-[.9em] font-medium text-bg transition-[.1s] hover:bg-primary-hover"
            >
              Add item
            </button>
            <div className="mb-[25px] max-w-[300px] text-[.85em] leading-[1.4] font-[450] text-white opacity-80">
              Start by creating a category and adding some items. You can import .pdf files.
            </div>
          </div>
        </div>
      </div>
      <div className="my-[22px] text-center text-[12px] font-[450] text-ink-2 uppercase">Your recent items will appear here when available.</div>
    </div>
  );
}
