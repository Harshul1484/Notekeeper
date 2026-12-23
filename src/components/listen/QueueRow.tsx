import type { HTMLAttributes, ReactNode } from "react";
import { useNavigate } from "react-router";
import type { Category, Item } from "../../db/schema";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trim()}…` : s);

/** Row-style item card (title, category · year · authors, color bar) with custom actions on the right. */
export function QueueRow({ item, category, authors, right, handle }: { item: Item; category?: Category; authors: string; right: ReactNode; handle?: HTMLAttributes<HTMLDivElement> }) {
  const navigate = useNavigate();
  const color = category?.color ?? "var(--background-color-secondary)";
  return (
    <div
      tabIndex={0}
      onClick={() => navigate(`/category/${item.category_id}/item/${item.id}`)}
      onKeyDown={(e) => e.key === "Enter" && navigate(`/category/${item.category_id}/item/${item.id}`)}
      className="group relative flex min-h-[50px] w-full cursor-pointer items-center gap-2 overflow-hidden rounded-[9px] bg-card py-2 pl-[11px] outline-none hover:bg-bg-2 focus:bg-bg-2"
    >
      <div
        className="absolute inset-y-0 left-0 w-[7px] rounded-l-[7px] opacity-40 group-hover:opacity-100 group-focus:opacity-100 data-[handle]:cursor-grab data-[handle]:active:cursor-grabbing"
        style={{ backgroundColor: color }}
        {...handle}
        onClick={(e) => handle && e.stopPropagation()}
      />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-[5px] pl-[11px]">
        <div className="w-full truncate text-[.9em] leading-none font-medium text-ink">{clip(item.title, 70)}</div>
        <div className="flex w-full items-center gap-[6px] truncate text-[.75em] leading-none text-ink-2 whitespace-nowrap">
          {category?.name ?? "No category"}
          {item.year && (
            <>
              <Sep />
              {item.views === 0 && "NEW • "}
              {item.year}
            </>
          )}
          {authors && (
            <>
              <Sep />
              {clip(authors, 40)}
            </>
          )}
        </div>
      </div>
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-y-0 right-0 z-[4] flex items-center gap-2 bg-[linear-gradient(90deg,transparent_0%,var(--card-color)_35%)] pr-[10px] pl-[30px] text-[14px] text-ink-2 group-hover:bg-[linear-gradient(90deg,transparent_0%,var(--background-color-secondary)_35%)]"
      >
        {right}
      </div>
    </div>
  );
}

const Sep = () => <span className="inline-flex h-[3px] w-[3px] flex-none self-center rounded-pill bg-black/50 dark:bg-white/50" />;
