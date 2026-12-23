import { RiCloseLine, RiSeedlingLine, RiSearchLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useNavigate } from "react-router";
import { db, type Item } from "../../db/schema";
import { addSource, removeSource, sourcesOf } from "../../db/notebooks";
import { searchLibrary } from "../../lib/search";
import { Sep } from "./NotebooksTab";

/** "First Last, First Last" for an item. */
export async function authorsOf(itemId: string) {
  const links = await db.items_authors.where("item_id").equals(itemId).toArray();
  const authors = await db.authors.bulkGet(links.map((l) => l.author_id));
  return authors.filter((a) => a != null).map((a) => `${a.first_name} ${a.last_name}`.trim()).join(", ");
}

/** Sources tab of the notebook sidebar: the page's items plus a search box to add more. */
export function SourcesPanel({ pageId }: { pageId: string }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const sources = useLiveQuery(
    async () =>
      Promise.all(
        (await sourcesOf(pageId)).map(async (s) => {
          const item = await db.items.get(s.item_id);
          return { ...s, item, category: item && (await db.categories.get(item.category_id)), authors: await authorsOf(s.item_id) };
        }),
      ),
    [pageId],
  );
  const results = useLiveQuery(() => searchLibrary(query), [query]) ?? [];

  const add = async (item: Item) => {
    await addSource(pageId, item.id);
    setQuery("");
  };

  if (!sources) return null;
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex flex-1 flex-col justify-between px-3.5">
        {sources.length === 0 ? (
          <div className="-mt-[100px] flex h-full w-full flex-1 flex-col items-center justify-center text-center text-[.9em] text-ink-2">
            <RiSeedlingLine className="mb-2.5 h-10 w-10" />
            <div className="mb-[5px] text-[1.1em] font-medium text-ink">No sources</div>
            <div className="leading-[1.4]">
              Search and select items to add
              <br /> them as sources to this page
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[5px]">
            {sources.map((s) =>
              s.item ? (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/category/${s.item!.category_id}/item/${s.item!.id}`)}
                  className="group relative flex min-h-[50px] w-full cursor-pointer items-center gap-2 overflow-hidden rounded-[9px] bg-card py-2 pr-3 pl-[11px] outline-none hover:bg-bg-2 focus:bg-bg-2"
                >
                  <div className="-my-[11px] -ml-[11px] min-h-[calc(100%+22px)] w-[7px] shrink-0 self-stretch rounded-l-[7px] opacity-40 group-hover:opacity-100" style={{ background: s.category?.color }} />
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-[5px]">
                    <div className="w-full truncate text-[.9em] leading-none font-medium text-ink">{s.item.title}</div>
                    <div className="flex w-full items-center gap-1.5 truncate text-[.75em] leading-none whitespace-nowrap text-ink-2">
                      {s.category?.name}
                      {s.item.views === 0 && (
                        <>
                          <Sep /> NEW
                        </>
                      )}
                      {s.item.year && (
                        <>
                          <Sep /> {s.item.year}
                        </>
                      )}
                      {s.authors && (
                        <>
                          <Sep /> <span className="truncate">{s.authors}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void removeSource(s.id);
                    }}
                    className="t12 pointer-events-none flex items-center gap-[9px] rounded-xl bg-bg-2 py-[7px] pr-2.5 pl-[7px] text-[13px] leading-none font-[450] text-ink-2 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-bg hover:text-ink"
                  >
                    <RiCloseLine className="h-4 w-4" /> Remove
                  </button>
                </div>
              ) : null,
            )}
          </div>
        )}
        <div className="mb-3.5 w-full">
          {query && results.length > 0 && (
            <div className="mx-auto my-2.5 max-h-[300px] w-[97%] overflow-y-auto rounded-[9px] border border-line bg-bg" style={{ boxShadow: "var(--shadow-modal)" }}>
              {results.map((r, i) => (
                <div
                  key={r.item.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => add(r.item)}
                  className={"relative flex h-9 cursor-pointer items-center gap-[9px] overflow-hidden border-b border-bg-2 px-2.5 text-[.9em] leading-none last:border-0 " + (i === active ? "bg-bg-2" : "")}
                >
                  <div className="font-mono font-medium text-ink-2 uppercase">{r.item.year ?? "n.d."}</div>
                  <div className="flex font-medium whitespace-nowrap">
                    {r.item.title}&nbsp;{r.item.type}
                  </div>
                  <div className={"absolute top-0 right-0 flex h-full items-center rounded-l-pill px-3 text-[.95em] font-normal text-ink-2 " + (i === active ? "bg-bg-2" : "bg-bg")}>
                    {r.category && (
                      <div className="flex items-center gap-[5px]">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.category.color }} />
                        {r.category.name}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="relative flex h-10 w-full items-center rounded-pill border border-line text-[.92em] leading-10 focus-within:[&>svg]:text-primary">
            <RiSearchLine className="t12 absolute -mt-px ml-[15px] h-5 w-5 text-ink" />
            <input
              data-search-bar
              value={query}
              placeholder="Search your items"
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, results.length - 1));
                else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
                else if (e.key === "Enter" && results[active]) void add(results[active].item);
                else if (e.key === "Escape") setQuery("");
                else return;
                e.preventDefault();
              }}
              className="h-full w-full flex-1 bg-transparent pr-[22px] pl-12 text-[15px] leading-none text-ink"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
