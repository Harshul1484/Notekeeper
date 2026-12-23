import { RiGlassesLine, RiQuestionAnswerFill } from "@remixicon/react";
import type { ComponentProps } from "react";
import { useNavigate } from "react-router";
import { authorsLabel, isNew } from "../../db/items";
import type { Item } from "../../db/schema";
import { cn } from "../../lib/util";
import { ProgressRing } from "../ui/ProgressRing";
import { Tooltip } from "../ui/Tooltip";
import { progressPct } from "./ItemCard";
import { itemRoute } from "./ItemMenu";
import type { ItemMeta } from "./useItemMeta";

const truncate = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "..." : s);
const Sep = () => <div className="inline-flex h-[3px] w-[3px] flex-[0_0_3px] self-center rounded-pill bg-black/50" />;

/** List row ("List items in rows", reading list): category color bar, title, meta line, counters on the right. */
/** Extra props (ref, onContextMenu…) come from a wrapping ItemMenu trigger. */
export function ItemRow({ item, meta, compact, className, ...rest }: { item: Item; meta?: ItemMeta; compact?: boolean } & ComponentProps<"div">) {
  const navigate = useNavigate();
  const category = meta?.categories[item.category_id];
  const authors = authorsLabel(meta?.authors[item.id] ?? []);
  const pct = progressPct(item.progress);
  return (
    <div {...rest} onClick={() => navigate(itemRoute(item))} className={cn("group relative flex min-h-[50px] w-full cursor-pointer items-center gap-2 overflow-hidden rounded-[9px] bg-card py-2 pl-[11px] outline-none hover:bg-bg-2", className)}>
      <div className="relative flex h-full w-full flex-[1_1_100%] items-center justify-between gap-[30px]">
        <div className="flex gap-[11px] self-stretch">
          <div className="-my-[11px] -ml-[11px] min-h-full flex-[0_0_7px] rounded-[7px_0_0_7px] opacity-40 group-hover:opacity-100" style={{ backgroundColor: category?.color }} />
          <div className="relative flex flex-[1_1_400px] flex-col items-start gap-[5px]">
            <div className="w-full truncate text-[.9em] leading-none font-medium text-ink">{truncate(item.title, 70)}</div>
            <div className="flex w-full gap-1.5 text-[.75em] leading-none whitespace-nowrap text-ink-2">
              {category?.name}
              <Sep />
              <span>
                {isNew(item) && <span>NEW • </span>}
                {item.year}
              </span>
              {authors && (
                <>
                  <Sep />
                  {truncate(authors, 40)}
                </>
              )}
            </div>
          </div>
        </div>
        <div
          className={cn(
            "absolute top-0 right-0 z-[4] flex h-full items-center justify-end gap-[15px] bg-[linear-gradient(90deg,rgba(255,255,255,0)_0%,var(--card-color)_35%)] pr-[17px] text-[14px] text-ink-2 group-hover:bg-[linear-gradient(90deg,rgba(255,255,255,0)_0%,var(--background-color-secondary)_35%)]",
            compact ? "gap-2 pr-2.5" : "min-w-[150px] flex-[0_0_150px]",
          )}
        >
          {meta?.reading.has(item.id) && (
            <Tooltip label="In reading list" side="left">
              <div className="flex items-center text-[13px] leading-none">
                <RiGlassesLine className="h-[18px] w-[18px]" />
              </div>
            </Tooltip>
          )}
          {pct > 0 && (
            <div className="-mx-[7px] flex text-[.95em]">
              <ProgressRing value={pct} size={18} stroke={3} />
            </div>
          )}
          <div className="flex items-center gap-[7px] text-[13px] leading-none">
            <RiQuestionAnswerFill className="h-4 w-4" />
            {!compact && (meta?.annotations[item.id] ?? 0)}
          </div>
        </div>
      </div>
    </div>
  );
}
