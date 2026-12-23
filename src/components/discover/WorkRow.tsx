import { RiExternalLinkLine } from "@remixicon/react";
import { useState } from "react";
import type { Work } from "../../lib/openalex";
import { cn } from "../../lib/util";
import { AddToLibrary } from "./AddToLibrary";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trim()}...` : s);

/**
 * One work in the feed or the search results: colored bar, title, "category · date · authors",
 * add-to-library on the right. Feed rows expand to show the abstract; search rows open the paper.
 */
export function WorkRow({ work, category, color, isSearchResult }: { work: Work; category?: string | null; color?: string; isSearchResult?: boolean }) {
  const [open, setOpen] = useState(false);
  const authors = work.authors.join(", ");
  const date = work.date ? new Date(work.date).toLocaleDateString("en-US", { year: "numeric", month: "short" }) : null;
  const activate = () => (isSearchResult ? window.open(work.url, "_blank", "noopener") : setOpen((o) => !o));
  return (
    <div>
      <div className="group relative flex min-h-[50px] w-full cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-[9px] bg-card py-2 pl-[17px] outline-none hover:bg-bg-2 focus-within:bg-bg-2">
        <div
          role={isSearchResult ? "link" : "button"}
          tabIndex={0}
          aria-label={isSearchResult ? `Open ${work.title} in browser` : `View details for ${work.title}`}
          onClick={activate}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), activate())}
          className="flex min-w-0 flex-1 overflow-hidden"
        >
          <div className="absolute inset-y-0 left-0 w-[7px] opacity-40 group-hover:opacity-100" style={{ backgroundColor: color ?? "var(--border-color)" }} />
          <div className="min-w-0 flex-1">
            <div className="mb-[6px] flex items-center gap-[6px] truncate text-[.9em] leading-none font-medium whitespace-nowrap text-ink">
              <span className="truncate">{work.title}</span>
              {isSearchResult && <RiExternalLinkLine className="h-[14px] w-[14px] flex-none text-primary opacity-0 transition-opacity duration-150 group-hover:opacity-100" aria-hidden />}
            </div>
            <div className="flex w-full gap-[6px] truncate text-[.75em] leading-none text-ink-2 whitespace-nowrap">
              {(category ?? work.venue) && (
                <>
                  <span>{category ?? work.venue}</span>
                  <Sep />
                </>
              )}
              {date && (
                <>
                  <span>{date}</span>
                  <Sep />
                </>
              )}
              {authors && <span>{clip(authors, 50)}</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-[0_0_50px] justify-end pr-2">
          <AddToLibrary work={work} />
        </div>
      </div>
      {open && (
        <div className="anim-fade p-3 text-[.9em] leading-[1.6]">
          <div className={cn("selectable cursor-default gap-[35px] columns-1 min-[1000px]:columns-3", !work.abstract && "italic opacity-60")}>{work.abstract ?? "No abstract available"}</div>
          <div className="mt-4 flex cursor-default items-center gap-2 border-b border-dashed border-bg-2 pb-3 text-[.9em] leading-none text-ink-2 select-none">
            <span>Sourced from OpenAlex</span>
            <span className="h-1 w-1 rounded-full bg-line" />
            <a href={work.url} target="_blank" rel="noopener noreferrer" className="cursor-pointer truncate hover:text-primary">{work.url}</a>
          </div>
        </div>
      )}
    </div>
  );
}

const Sep = () => <span className="inline-flex h-[3px] w-[3px] flex-none self-center rounded-pill bg-black/50 dark:bg-white/50" />;
