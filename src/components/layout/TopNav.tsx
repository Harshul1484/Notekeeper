import { RiAddLine, RiSearchLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { db } from "../../db/schema";
import { getUncategorized } from "../../db/repo";
import { useUI } from "../../store/ui";
import { cn } from "../../lib/util";
import { AccountMenu } from "./AccountMenu";
import { Tooltip } from "../ui/Tooltip";

// Listen and Trash show no second crumb in the desktop app.
const CONTEXT: Record<string, string> = {
  "/": "Recent",
  "/reading-list": "Reading list",
  "/discover": "Discover",
};

export const roundButton =
  "t12 relative flex h-[27px] w-[27px] items-center justify-center rounded-pill border-2 border-line text-ink-2 hover:border-primary hover:brightness-110 active:border-primary-hover";

/** Top bar. `crumb` adds a third breadcrumb (item/notebook/canvas title); `right` replaces the default right-side buttons. */
export function TopNav({ crumb, right }: { crumb?: ReactNode; right?: ReactNode } = {}) {
  const { pathname } = useLocation();
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const set = useUI((s) => s.set);
  const category = useLiveQuery(() => (categoryId ? db.categories.get(categoryId) : undefined), [categoryId]);
  // The desktop shows the pill on every top-level route and the round + inside a category.
  const isRoot = pathname.split("/").length === 2;

  const openAdd = async () => set({ addItemFor: category?.id ?? (await getUncategorized()).id });

  return (
    <nav className="fixed top-0 z-[99] h-[59px] w-[calc(100vw-8px)] bg-[linear-gradient(var(--background-color)_50%,transparent_100%)] pr-[18px] pl-[20px] text-[14px] leading-none font-medium">
      <div className="flex h-full items-center justify-between">
        <div className="h-9 flex-[1_1_200px] overflow-hidden leading-9">
          <div className="t12 mr-5 flex flex-[1_1_200px] items-center justify-start">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="t12 my-[7px] flex cursor-default items-center rounded-[7px] px-1.5 py-1 leading-none whitespace-nowrap hover:bg-bg-2 active:bg-bg-3"
            >
              My Library
            </button>
            {CONTEXT[pathname] || category ? <div className="mx-[5px] text-ink-2 opacity-60">/</div> : null}
            {category ? (
              <div className="anim-rise flex">
                <button
                  type="button"
                  className="t12 my-[7px] flex cursor-default items-center rounded-[7px] px-1.5 py-1 leading-none whitespace-nowrap hover:bg-bg-2 active:bg-bg-3"
                  onClick={() => navigate(`/category/${category.id}`)}
                >
                  <div className="mr-[7px] h-[10px] w-[10px] rounded-pill" style={{ backgroundColor: category.color }} />
                  {category.name}
                </button>
              </div>
            ) : (
              <div className="my-[7px] flex items-center px-1.5 py-1 leading-none whitespace-nowrap">{CONTEXT[pathname] ?? ""}</div>
            )}
            {crumb && (
              <>
                <div className="mx-[5px] text-ink-2 opacity-60">/</div>
                <div className="anim-rise my-[7px] flex max-w-[420px] items-center overflow-hidden px-1.5 py-1 leading-none text-ellipsis whitespace-nowrap">{crumb}</div>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-[0_1_auto] items-center justify-end gap-2 pl-[22px]">
          {right !== undefined ? (
            right
          ) : isRoot ? (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center justify-center gap-2 self-center rounded-pill py-[7px] pr-[13px] pl-3 text-[.95em] font-[450] text-primary shadow-[0_0_0_2px_var(--primary-color)] transition-[.1s] hover:text-primary-hover hover:shadow-[0_0_0_2px_var(--primary-color-hover)]"
            >
              <RiAddLine className="h-[13px] w-[13px]" /> Add item
            </button>
          ) : (
            <div className="anim-rise">
              <Tooltip label="Add item" side="bottom">
                <button type="button" onClick={openAdd} className={roundButton} aria-label="Add item">
                  <RiAddLine className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>
          )}
          {right === undefined && (
          <Tooltip label="Search" shortcut="Mod+K" side="bottom">
            <button type="button" onClick={() => set({ searchOpen: true })} className={cn(roundButton)} aria-label="Search">
              <RiSearchLine className="h-[15px] w-[15px]" />
            </button>
          </Tooltip>
          )}
          {right === undefined && <AccountMenu />}
        </div>
      </div>
      <Link to="/" className="sr-only">
        Home
      </Link>
    </nav>
  );
}
