import { RiArrowGoBackLine, RiDeleteBinFill, RiQuestionAnswerFill } from "@remixicon/react";
import type { ComponentProps } from "react";
import { useNavigate } from "react-router";
import { authorsLabel, isNew } from "../../db/items";
import { deleteItemPermanently, restoreItem } from "../../db/repo";
import type { Item } from "../../db/schema";
import { pageTintStyle } from "../../lib/pageColor";
import { useSettings } from "../../lib/settings";
import { cn } from "../../lib/util";
import { ProgressRing } from "../ui/ProgressRing";
import { itemRoute } from "./ItemMenu";
import type { ItemMeta } from "./useItemMeta";

export const progressPct = (p: number) => Math.round(p <= 1 ? p * 100 : p);

const shape = "rounded-[9px_20px_20px_9px]";

/** Grid card: page-colored sheet with a darker "back" sheet that peeks out on hover. */
export function ItemCard({ item, meta, trash, className, ...rest }: { item: Item; meta?: ItemMeta; trash?: boolean } & ComponentProps<"div">) {
  const navigate = useNavigate();
  const dark = useSettings((s) => s.theme === "dark");
  const fresh = !trash && isNew(item);
  const authors = authorsLabel(meta?.authors[item.id] ?? []);
  const pct = progressPct(item.progress);
  return (
    <div {...rest} className={cn("group relative outline-none", className)} style={pageTintStyle(item.color ?? "grey", dark)}>
      <div
        onClick={() => !trash && navigate(itemRoute(item))}
        className={cn(
          "relative z-[3] flex h-[295px] w-full origin-[left_center] flex-col justify-between gap-2 overflow-hidden border border-line bg-bg-2 p-2.5 shadow-[0_1px_0_0_var(--background-color-secondary)] transition-all duration-200 ease-in-out",
          shape,
          !trash && "cursor-pointer",
          "group-hover:origin-[left_bottom] group-hover:[transform:rotate(-1deg)_skew(-1deg)_scaleX(.98)] group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)] group-hover:brightness-105 group-active:[transform:none]",
        )}
      >
        <div className="flex flex-1 flex-col justify-between">
          <div className="relative flex flex-1 flex-col justify-start gap-2 overflow-hidden">
            <div className="flex h-[22px] items-center gap-[5px] pt-px text-[13px] leading-[1.4] whitespace-nowrap text-ink-2">
              {(fresh || item.year) && (
                <span className="mr-0.5 rounded-[7px] bg-bg px-[5px] py-0.5 font-medium">
                  {fresh && <span className="font-semibold">NEW • </span>}
                  {item.year}
                </span>
              )}
              <span className="overflow-hidden text-[14px] font-[450]">{meta?.categories[item.category_id]?.name}</span>
            </div>
            {/* shortcut: our Source Serif build runs ~1% wider than the desktop's, so titles wrapped a line early; drop the tracking if the opsz font variant is adopted */}
            <div className="font-serif text-[1.16em] leading-[1.28] font-medium tracking-[-0.01em] text-ink">{item.title}</div>
            {!trash && <div className="flex flex-wrap items-center gap-x-[3px] text-[13px] leading-[1.5] text-ink-2">{authors}</div>}
          </div>
          <div className="relative mx-[3px] mt-2.5 -mb-[3px] flex flex-[0_0_auto] items-center justify-between text-[14px] text-ink-2">
            <div className="flex items-center gap-[7px] text-[13px] leading-none">
              <div className="flex items-center gap-[7px]">
                <RiQuestionAnswerFill className="h-4 w-4" />
                {meta?.annotations[item.id] ?? 0}
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[.95em]">{pct > 0 && <div className="-mr-1 flex"><ProgressRing value={pct} size={18} stroke={3} /></div>}</div>
          </div>
        </div>
        {trash && (
          <div className="absolute bottom-0 left-0 flex h-[150px] max-h-[140px] w-full items-end p-2 [background-image:repeating-linear-gradient(-55deg,transparent,transparent_5px,var(--background-color)_5px,var(--background-color)_10px)]">
            <div className="absolute inset-0 bg-[linear-gradient(to_top,transparent_0%,var(--background-color-secondary)_80%)]" />
            <div className="relative z-[2] flex w-full flex-col gap-2">
              <button type="button" onClick={() => void restoreItem(item.id)} className={cn(trashButton, "bg-ink-2 text-bg-2 hover:bg-bg hover:text-ink")}>
                <RiArrowGoBackLine /> Restore
              </button>
              <button
                type="button"
                onClick={() => window.confirm("Are you sure you want to permanently delete this item? This action cannot be undone.") && void deleteItemPermanently(item.id)}
                className={cn(trashButton, "bg-[#dc3545] text-white hover:bg-[#c82333] hover:text-white")}
              >
                <RiDeleteBinFill /> Delete Forever
              </button>
            </div>
          </div>
        )}
      </div>
      <div className={cn("absolute top-0 left-0 z-0 h-full w-full bg-bg-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,.2),inset_0_0_0_1px_rgba(0,0,0,.1)] brightness-[.85] transition-all duration-150 ease-in-out group-hover:shadow-[inset_0_0_0_1px_rgba(255,255,255,.2),inset_0_0_0_1px_rgba(0,0,0,.1),-1px_1px_1px_rgba(0,0,0,.1)]", shape)} />
    </div>
  );
}

const trashButton = "t12 flex items-center gap-1.5 rounded-xl py-[7px] pr-2.5 pl-[9px] text-[13px] leading-none font-[450] [&>svg]:h-4 [&>svg]:w-4";

/** Placeholder while an import is running. */
export const SkeletonCard = () => <div className={cn("h-[295px] w-full animate-pulse border border-dashed border-line bg-bg-2 opacity-60", shape)} />;
