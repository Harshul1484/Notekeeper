import * as Dialog from "@radix-ui/react-dialog";
import { RiSearchLine } from "@remixicon/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { searchLibrary, type SearchResult } from "../../lib/search";
import { cn, plural } from "../../lib/util";
import { useUI } from "../../store/ui";

const SHADOW = "shadow-[rgba(14,18,22,.35)_0_10px_38px_-10px,rgba(14,18,22,.2)_0_10px_20px_-15px]";

export function SearchDialog() {
  const close = () => useUI.getState().set({ searchOpen: false });
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(
      () =>
        void searchLibrary(query).then((r) => {
          setResults(r);
          setActive(0);
        }),
      120,
    );
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, results]);

  const open = (r: SearchResult) => {
    navigate(`/category/${r.item.category_id}/item/${r.item.id}`);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % Math.max(results.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === "Enter" && results[active]) open(results[active]);
  };

  return (
    // Not the shared Modal: the desktop search sits at 25% from the top above the nav, undimmed by blur.
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="anim-fade fixed inset-0 z-[1000] bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => e.stopPropagation()}
          className="anim-fade fixed top-1/4 left-1/2 z-[1100] w-[90vw] max-w-[600px] -translate-x-1/2 outline-none"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <div className={cn("group relative mt-2 flex h-[45px] w-full items-center rounded-pill border border-line bg-bg text-[.92em]", SHADOW)}>
            <RiSearchLine className="absolute mt-[-1px] ml-[15px] size-5 text-ink transition-colors duration-[220ms] group-focus-within:text-primary" />
            <input
              autoFocus
              placeholder="Search your items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              className="h-full flex-1 bg-transparent pr-[22px] pl-12 text-[15px] leading-none text-ink"
            />
            <div className="px-4 leading-none text-ink-2 opacity-50">{plural(results.length, "item")}</div>
          </div>
          {results.length > 0 && (
            <div
              ref={listRef}
              className={cn("mx-auto mt-[10px] max-h-[300px] w-[97%] overflow-y-scroll rounded-[9px] border border-line bg-bg", SHADOW)}
            >
              {results.map((r, i) => (
                <div
                  key={r.item.id}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => open(r)}
                  className={cn(
                    "relative flex h-9 cursor-pointer items-start gap-[9px] overflow-hidden border-b border-bg-2 p-[10px] text-[.9em] leading-none whitespace-nowrap last:border-b-0",
                    i === active && "bg-bg-2",
                  )}
                >
                  <div className="font-mono font-medium text-ink-2 uppercase">{String(r.item.year ?? "0000").slice(0, 4)}</div>
                  <div className="flex font-medium">
                    {r.item.title} {r.item.type}
                    {r.via && <span className="ml-2 font-normal text-ink-3">in {r.via}s</span>}
                    <div
                      className={cn(
                        "absolute top-0 right-0 flex h-full items-center rounded-l-pill bg-bg px-3 text-[.95em] font-normal text-ink-2",
                        i === active && "bg-bg-2",
                      )}
                    >
                      <div className="flex items-center gap-[5px]">
                        <div
                          className="inline-block size-[10px] rounded-full"
                          style={{
                            backgroundColor: r.category?.color ?? "#888",
                          }}
                        />
                        {r.category?.name ?? "Uncategorized"}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
