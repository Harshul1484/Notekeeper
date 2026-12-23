import { RiAddLine, RiCloseLine, RiFileCopyFill, RiFileFill, RiLayoutMasonryFill } from "@remixicon/react";
import { CategoryInfoPopover } from "../components/layout/CategoryInfoPopover";
import { useLiveQuery } from "dexie-react-hooks";
import type { ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { db } from "../db/schema";
import { deleteCategory, liveItems, sortByPosition, updateCategory } from "../db/repo";
import { cn } from "../lib/util";
import { useUI } from "../store/ui";
import { ItemsTab } from "../components/library/ItemsTab";
import { NotebooksTab } from "../components/notebooks/NotebooksTab";
import { CanvasesTab, createCanvasAndOpen } from "../components/canvas/CanvasesTab";
import { Link } from "react-router";

type Tab = "items" | "notebooks" | "canvases";

/** `/category/:categoryId` — editable header, folder tabs, and the items/notebooks/canvases of one category. */
export function CategoryPage() {
  const { categoryId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as Tab) || "items";
  const navigate = useNavigate();
  const category = useLiveQuery(() => db.categories.get(categoryId), [categoryId]);
  const items = useLiveQuery(() => liveItems(categoryId), [categoryId]);
  const children = useLiveQuery(() => db.categories.where("parent_category_id").equals(categoryId).toArray(), [categoryId]);
  const extras = useLiveQuery(
    async () => (await db.notebooks.where("category_id").equals(categoryId).count()) + (await db.canvases.where("category_id").equals(categoryId).count()),
    [categoryId],
  );
  const set = useUI((s) => s.set);

  if (category === undefined || items === undefined || extras === undefined || children === undefined) return null;
  if (category === null) {
    navigate("/", { replace: true });
    return null;
  }

  const saveTitle = (v: string) => {
    const name = v.trim();
    if (name && name !== category.name) void updateCategory(category.id, { name });
  };
  const setTab = (t: Tab) => setParams(t === "items" ? {} : { tab: t }, { replace: true });

  if (items.length === 0 && children.length === 0 && extras === 0) {
    return (
      <div className="relative mb-6 flex h-[calc(100%-24px)] w-full flex-col items-center">
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-[17px] bg-wash text-center text-ink-2">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,var(--background-color)_0%,var(--background-color-secondary)_60%)] opacity-10" />
          <div className="relative flex h-[45px] items-center rounded-pill border-2 border-line pr-4 pl-3 leading-none">
            <div className="t12 mr-3 h-5 w-5 min-w-5 rounded-xl hover:scale-110" style={{ background: category.color }} />
            <input
              key={category.id}
              defaultValue={category.name}
              placeholder="Category title"
              className="-mt-0.5 flex-1 bg-transparent text-[1.2rem] leading-none font-medium"
              onBlur={(e) => saveTitle(e.currentTarget.value)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
          </div>
          <div className="relative max-w-[200px] text-[.85em] leading-[1.5]">This category is empty start by importing a item.</div>
          <div className="relative flex h-[100px] w-0.5 bg-line" />
          <div className="relative mt-[5px] flex flex-col items-center gap-3">
            <EmptyButton icon={<RiAddLine />} onClick={() => createCanvasAndOpen(category.id, navigate)}>Create Canvas</EmptyButton>
            <EmptyButton icon={<RiAddLine />} onClick={() => set({ addItemFor: category.id })}>Add Item</EmptyButton>
            <EmptyButton
              icon={<RiCloseLine />}
              onClick={async () => {
                await deleteCategory(category.id);
                navigate(-1);
              }}
            >
              Delete
            </EmptyButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col items-center">
      <div className="relative -mt-2 mb-0.5 flex w-full flex-col justify-between rounded-t-[32px]">
        <div className="relative flex items-center justify-start gap-3">
          <div className="relative cursor-default font-serif leading-none font-semibold [text-shadow:1px_1px_1px_rgba(255,255,255,.15)]">
            <input
              key={category.id}
              defaultValue={category.name}
              maxLength={32}
              aria-label="Category title"
              className="min-w-[60px] bg-transparent text-[2.8em] tracking-[-.5px] text-ink [field-sizing:content]"
              onBlur={(e) => saveTitle(e.currentTarget.value)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
          </div>
          <div className="relative flex flex-[1_0_auto] gap-2">
            <CategoryInfoPopover category={category} itemCount={items.length} />
          </div>
        </div>
        <div className="relative mt-[5px] w-[600px] max-w-full text-[.95em] font-normal opacity-95">
          <textarea
            key={category.id}
            defaultValue={category.description ?? ""}
            placeholder={`A description or notes about ${category.name}`}
            rows={1}
            // Size to the saved text on mount too, not only while typing.
            ref={(el) => {
              if (!el) return;
              el.style.height = "0px";
              el.style.height = `${el.scrollHeight}px`;
            }}
            className="inline-block w-full resize-none bg-transparent py-0.5 font-mono text-[1.1em] leading-[1.45] text-ink-2 outline-none"
            onBlur={(e) => {
              const description = e.currentTarget.value.trim() || null;
              if (description !== category.description) void updateCategory(category.id, { description });
            }}
            onInput={(e) => {
              e.currentTarget.style.height = "0px";
              e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
            }}
          />
        </div>
      </div>

      <div className="mt-5 -mr-5 flex h-full w-[calc(100%+20px)] flex-col">
        <div className="flex w-full items-end">
          <TabButton active={tab === "items"} onClick={() => setTab("items")} icon={<RiFileFill />} label="Items" first />
          <TabButton active={tab === "notebooks"} onClick={() => setTab("notebooks")} icon={<RiFileCopyFill />} label="Notebooks" />
          <TabButton active={tab === "canvases"} onClick={() => setTab("canvases")} icon={<RiLayoutMasonryFill />} label="Canvases" last />
          <div className="flex-1 rounded-tr-2xl border-b border-line" />
        </div>
        <div className="flex-1 border-l border-line bg-bg px-[18px] pb-[18px]">
          {tab === "items" && (
            <div className="flex w-full flex-col">
              {children.length > 0 && (
                <>
                  <HeadSep>Subcategories</HeadSep>
                  <div className="flex flex-wrap gap-2.5">
                    {sortByPosition(children).map((c) => (
                      <Link key={c.id} to={`/category/${c.id}`} className="t12 flex items-center gap-2 rounded-pill bg-wash px-3 py-[7px] text-[.9em] font-[450] no-underline hover:bg-wash-hover">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </>
              )}
              <ItemsTab category={category} items={items} />
            </div>
          )}
          {tab === "notebooks" && <NotebooksTab categoryId={category.id} />}
          {tab === "canvases" && <CanvasesTab categoryId={category.id} />}
        </div>
      </div>
    </div>
  );
}

function HeadSep({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full cursor-default items-center gap-3.5 px-2.5 py-3 text-[.9em] font-[450] whitespace-nowrap">
      {children}
      <div className="my-5 h-px w-full flex-1 bg-bg-2" />
    </div>
  );
}

function EmptyButton({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="t12 relative flex items-center gap-1.5 rounded-pill bg-wash px-[11px] py-[7px] text-[.85em] leading-none font-[450] hover:bg-wash-hover [&>svg]:h-[9px] [&>svg]:w-[9px]">
      {icon}
      {children}
    </button>
  );
}

function TabButton({ active, onClick, icon, label, first, last }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; first?: boolean; last?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "folder-tab relative -mr-px flex items-center gap-[7px] rounded-t-2xl border border-line px-[18px] pt-2 text-[.95em] font-[450] transition-colors [&>svg]:h-4 [&>svg]:w-4",
        // Keep the two states' classes disjoint: Tailwind resolves bg-bg vs bg-bg-2 by stylesheet order, not by which was added last.
        active ? "active z-[2] border-b-0 bg-bg pb-2 text-ink" : "bg-bg-2 pb-[7px] text-ink-2 hover:text-ink",
        last && "last",
      )}
    >
      {active && !first && <span className="corner-left" />}
      {icon}
      {label}
      <span className="corner-right" />
    </button>
  );
}
