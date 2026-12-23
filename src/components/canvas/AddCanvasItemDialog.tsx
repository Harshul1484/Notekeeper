import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import type { Item } from "../../db/schema";
import { searchLibrary } from "../../lib/search";
import { cn } from "../../lib/util";
import { Modal } from "../ui/Modal";

/** "Add an item to the canvas": search the library, pick an item. */
export function AddCanvasItemDialog({ onPick, onClose }: { onPick: (item: Item) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useLiveQuery(() => searchLibrary(query), [query]) ?? [];

  return (
    <Modal label="Add an item to the canvas" onClose={onClose} className="mt-[calc(25dvh-24px)] max-w-[550px] self-start" style={{ boxShadow: "none" }}>
      <h2 className="m-0 flex items-center justify-between px-3 text-[14px] font-normal text-ink">
        Add an item to the canvas
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-pill bg-line px-2 py-0.5 text-ink">
          Close
        </button>
      </h2>
      <div className="mt-2 h-[45px] w-full rounded-pill bg-bg text-[.92em] leading-[45px]" style={{ boxShadow: "var(--shadow-modal)" }}>
        <input
          autoFocus
          value={query}
          placeholder="Search your library for pdfs"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, results.length - 1));
            else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
            else if (e.key === "Enter" && results[active]) onPick(results[active].item);
            else return;
            e.preventDefault();
          }}
          className="h-full w-full bg-transparent px-[22px] text-[15px] leading-none text-ink"
        />
      </div>
      {query && results.length > 0 && (
        <div className="mx-auto my-2.5 max-h-[300px] w-[97%] overflow-y-auto rounded-[9px] border border-line bg-bg p-[3px]" style={{ boxShadow: "var(--shadow-modal)" }}>
          {results.map((r, i) => (
            <div
              key={r.item.id}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => onPick(r.item)}
              className={cn("flex cursor-pointer items-center gap-1.5 overflow-hidden rounded-md px-2.5 py-[5px] text-[.9em] whitespace-nowrap select-none", i === active && "bg-bg-2")}
            >
              <span className="font-medium text-ink">{r.item.year ?? "n.d."}</span>
              <span className="truncate">{r.item.title}</span>
              <span className="text-ink-2">{r.item.type}</span>
            </div>
          ))}
        </div>
      )}
      <p className="mx-2.5 my-[9px] max-w-[360px] text-[.8em] leading-[1.5] text-ink opacity-50">Only PDF documents are supported at the moment.</p>
    </Modal>
  );
}
