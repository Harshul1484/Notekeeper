import { DndContext, DragOverlay, PointerSensor, closestCenter, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { RiAddLine, RiChat3Line, RiDeleteBinLine, RiFileTextLine, RiInputCursorMove, RiLayoutGridLine, RiMagicLine, RiPencilLine, RiSettings3Line } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router";
import { db, type Category } from "../../db/schema";
import { createCategory, nestCategory, reorderCategories, sortByPosition, updateCategory } from "../../db/repo";
import { cn } from "../../lib/util";
import { useUI } from "../../store/ui";
import { menuContentClass, menuItemClass, menuSeparatorClass } from "../ui/menu";
import { Tooltip } from "../ui/Tooltip";

/** "New category", then "New category 1", "New category 2", … */
function nextName(all: Category[]) {
  const taken = new Set(all.map((c) => c.name));
  if (!taken.has("New category")) return "New category";
  let n = 1;
  while (taken.has(`New category ${n}`)) n++;
  return `New category ${n}`;
}

interface Row {
  cat: Category;
  depth: number;
  childCount: number;
}

export function Sidebar() {
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];
  const items = useLiveQuery(() => db.items.filter((i) => !i.deleted_at).toArray(), []) ?? [];
  const readingCount = useLiveQuery(() => db.reading_list.filter((r) => !r.finished_at).count(), []) ?? 0;
  const listenCount = useLiveQuery(() => db.playlist.filter((p) => !p.played_at).count(), []) ?? 0;
  const navigate = useNavigate();
  const set = useUI((s) => s.set);
  const { categoryId: activeId } = useParams();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [dragging, setDragging] = useState<Category | null>(null);
  const [nestTarget, setNestTarget] = useState<string | null>(null);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of items) m[i.category_id] = (m[i.category_id] ?? 0) + 1;
    return m;
  }, [items]);

  const rows = useMemo<Row[]>(() => {
    const roots = sortByPosition(categories.filter((c) => !c.parent_category_id));
    const out: Row[] = [];
    for (const r of roots) {
      const kids = sortByPosition(categories.filter((c) => c.parent_category_id === r.id));
      out.push({ cat: r, depth: 0, childCount: kids.length });
      if (kids.length && (expanded[r.id] ?? true) && dragging?.id !== r.id) for (const k of kids) out.push({ cat: k, depth: 1, childCount: 0 });
    }
    return out;
  }, [categories, expanded, dragging]);

  // Keep the active category's parent open.
  useEffect(() => {
    const active = categories.find((c) => c.id === activeId);
    if (active?.parent_category_id) setExpanded((e) => ({ ...e, [active.parent_category_id!]: true }));
  }, [activeId, categories]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragStart = (e: DragStartEvent) => setDragging(categories.find((c) => c.id === e.active.id) ?? null);
  const onDragOver = (e: DragOverEvent) => {
    const over = String(e.over?.id ?? "");
    setNestTarget(over.startsWith("nest:") ? over.slice(5) : over === "unnest" ? "unnest" : null);
  };
  const onDragEnd = async (e: DragEndEvent) => {
    const active = categories.find((c) => c.id === e.active.id);
    const overId = String(e.over?.id ?? "");
    setDragging(null);
    setNestTarget(null);
    if (!active || !overId) return;
    if (overId === "unnest") return void nestCategory(active.id, null);
    if (overId.startsWith("nest:")) {
      const target = overId.slice(5);
      if (target !== active.id && target !== active.parent_category_id) {
        setExpanded((x) => ({ ...x, [target]: true }));
        await nestCategory(active.id, target);
      }
      return;
    }
    const over = categories.find((c) => c.id === overId);
    if (!over || over.id === active.id) return;
    const parent = over.parent_category_id ?? null;
    // A category with children can only be reordered among roots.
    if (parent && categories.some((c) => c.parent_category_id === active.id)) return;
    const siblings = sortByPosition(categories.filter((c) => (c.parent_category_id ?? null) === parent && c.id !== active.id));
    const overIndex = siblings.findIndex((c) => c.id === over.id);
    const ids = siblings.map((c) => c.id);
    const fromAbove = (active.parent_category_id ?? null) === parent && active.position < over.position;
    ids.splice(fromAbove ? overIndex + 1 : overIndex, 0, active.id);
    await reorderCategories(ids, parent);
  };

  const newCategory = async () => {
    const c = await createCategory({ name: nextName(categories) });
    navigate(`/category/${c.id}`);
  };

  return (
    <div className="mr-[18px] flex h-full min-w-[250px] flex-col pt-[62px] pr-4 pb-5 pl-[26px] text-[14px]">
      <div className="mb-5 flex flex-col gap-[5px] font-[450]">
        <SideLink to="/">Recent</SideLink>
        <SideLink to="/reading-list" count={readingCount}>Reading list</SideLink>
        <SideLink to="/discover">Discover</SideLink>
        <SideLink to="/listen" count={listenCount}>Listen</SideLink>
      </div>
      <div className="mb-2 cursor-default text-[14px] font-medium text-ink">My library</div>
      <div className="relative flex min-h-[100px] flex-col">
        <div className="relative -ml-0.5 flex-1 overflow-y-auto pr-[14px] pl-0.5 [scrollbar-width:thin]">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
            <UnnestZone active={nestTarget === "unnest"} visible={!!dragging?.parent_category_id} />
            <SortableContext items={rows.map((r) => r.cat.id)} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-1">
                {rows.map((r) => (
                  <CategoryRow
                    key={r.cat.id}
                    row={r}
                    count={counts[r.cat.id] ?? 0}
                    active={r.cat.id === activeId}
                    expanded={expanded[r.cat.id] ?? true}
                    onToggle={() => setExpanded((e) => ({ ...e, [r.cat.id]: !(e[r.cat.id] ?? true) }))}
                    nestActive={nestTarget === r.cat.id}
                    canNest={!!dragging && dragging.id !== r.cat.id && r.depth === 0 && !categories.some((c) => c.parent_category_id === dragging.id)}
                    onAddSub={async () => {
                      const c = await createCategory({ parent_category_id: r.cat.id, name: nextName(categories) });
                      setExpanded((e) => ({ ...e, [r.cat.id]: true }));
                      navigate(`/category/${c.id}`);
                    }}
                  />
                ))}
              </div>
            </SortableContext>
            <DragOverlay dropAnimation={null}>
              {dragging && (
                <div className="flex items-center text-[.9em] whitespace-nowrap text-ink-2">
                  <div className="mr-2 h-3 w-3 rounded-full" style={{ background: dragging.color }} />
                  {dragging.name}
                  {rows.find((r) => r.cat.id === dragging.id)?.childCount ? (
                    <div className="ml-[5px] flex h-5 items-center justify-center rounded-lg bg-black/10 px-[5px] text-[.8em]">
                      {rows.find((r) => r.cat.id === dragging.id)?.childCount}
                    </div>
                  ) : null}
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </div>
        <div className="pointer-events-none absolute right-[14px] bottom-[44px] left-0 h-5 bg-[linear-gradient(to_bottom,transparent,var(--background-color))]" />
        <div className="relative z-[2] my-[14px] flex items-center font-medium">
          <button type="button" onClick={newCategory} className="t12 -ml-[5px] flex items-center rounded-[7px] px-[9px] py-[5px] leading-[14px] text-ink hover:bg-bg-2">
            New category <RiAddLine className="ml-[5px] h-[10px] w-[10px]" />
          </button>
          <Tooltip label="Start from a template">
            <button type="button" aria-label="Start from a template" onClick={() => set({ templatesOpen: true })} className="t12 mr-[14px] ml-auto grid size-6 place-items-center rounded-[7px] text-ink-2 hover:bg-bg-2 hover:text-ink">
              <RiMagicLine className="size-[14px]" />
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="group/footer relative mt-auto -ml-[9px] flex flex-col items-start justify-end gap-[5px]" role="region" aria-label="Sidebar footer actions">
        <div className="flex w-full flex-col">
          <FooterItem hidden>
            <NavLink to="/trash" className={({ isActive }) => footerCard(isActive)}>
              <RiDeleteBinLine className="h-[15px] w-[15px]" />
              <div className="mt-0.5">Trash</div>
            </NavLink>
          </FooterItem>
          <FooterItem hidden>
            <a href="https://github.com/Harshul1484/Notekeeper/issues" target="_blank" rel="noreferrer" className={footerCard(false)}>
              <RiChat3Line className="h-[15px] w-[15px]" />
              <div className="mt-0.5">Feedback</div>
            </a>
          </FooterItem>
          <FooterItem>
            <button type="button" onClick={() => set({ settingsOpen: true })} className={footerCard(false)}>
              <RiSettings3Line className="h-[15px] w-[15px]" />
              <div className="mt-0.5">Settings</div>
            </button>
          </FooterItem>
        </div>
      </div>
    </div>
  );
}

const footerCard = (active: boolean) =>
  cn(
    "flex w-fit items-center justify-between gap-1.5 rounded-pill py-2 pr-3 pl-[9px] pb-[7px] text-[.95em] leading-none text-ink-2 transition-all duration-100 hover:bg-bg-2 hover:cursor-pointer active:bg-bg-2",
    active && "font-medium text-ink",
  );

function FooterItem({ children, hidden }: { children: React.ReactNode; hidden?: boolean }) {
  return (
    <div
      className={cn(
        "overflow-hidden transition-all duration-200 ease-out",
        hidden
          ? "mb-0 max-h-0 translate-y-2 scale-95 opacity-0 group-focus-within/footer:mb-[5px] group-focus-within/footer:max-h-10 group-focus-within/footer:translate-y-0 group-focus-within/footer:scale-100 group-focus-within/footer:opacity-100 group-hover/footer:mb-[5px] group-hover/footer:max-h-10 group-hover/footer:translate-y-0 group-hover/footer:scale-100 group-hover/footer:opacity-100"
          : "mb-0 max-h-10 opacity-100",
      )}
    >
      {children}
    </div>
  );
}

function SideLink({ to, children, count }: { to: string; children: React.ReactNode; count?: number }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cn("mt-[.65em] flex w-full items-center justify-between gap-1.5 text-[1em] leading-none text-ink-2 no-underline hover:text-ink", isActive && "font-medium text-ink")
      }
    >
      {children}
      <div className="flex-[0_0_auto] text-ink-2 opacity-50">{count ? count : ""}</div>
    </NavLink>
  );
}

function UnnestZone({ active, visible }: { active: boolean; visible: boolean }) {
  const { setNodeRef } = useDroppable({ id: "unnest" });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex items-center justify-center overflow-hidden rounded text-[12px] text-ink-2 transition-all duration-200",
        visible ? (active ? "mb-2 h-[30px] border-2 border-dashed border-[rgba(255,100,100,.3)] bg-[rgba(255,100,100,.1)] opacity-100" : "mb-2 h-[30px] border-2 border-dashed border-transparent opacity-60") : "h-0 opacity-0",
      )}
    >
      {visible && "Drop here to unnest"}
    </div>
  );
}

interface RowProps {
  row: Row;
  count: number;
  active: boolean;
  expanded: boolean;
  nestActive: boolean;
  canNest: boolean;
  onToggle: () => void;
  onAddSub: () => void;
}

function CategoryRow({ row, count, active, expanded, nestActive, canNest, onToggle, onAddSub }: RowProps) {
  const { cat, depth, childCount } = row;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id });
  const nest = useDroppable({ id: `nest:${cat.id}`, disabled: !canNest || depth > 0 });
  const [renaming, setRenaming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (renaming) inputRef.current?.select();
  }, [renaming]);

  const commitName = (name: string) => {
    setRenaming(false);
    const trimmed = name.trim();
    if (trimmed && trimmed !== cat.name) void updateCategory(cat.id, { name: trimmed });
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div
          ref={setNodeRef}
          style={{ transform: CSS.Transform.toString(transform), transition, paddingLeft: depth ? 16 : 0 }}
          className={cn(
            "relative flex items-center text-ink-2 no-underline select-none",
            active && "font-medium text-ink",
            depth > 0 && "opacity-90",
            isDragging && "opacity-30",
            nestActive && "rounded bg-[rgba(0,120,255,.1)]",
          )}
          {...attributes}
          role="button"
          tabIndex={0}
          onDoubleClick={() => setRenaming(true)}
        >
          <div
            {...listeners}
            className={cn("t12 mr-2 h-3 w-3 min-w-3 cursor-grab rounded-pill hover:scale-110 active:cursor-grabbing", depth > 0 && "mr-[7px] h-[11px] w-[11px] min-w-[11px]")}
            style={{ backgroundColor: cat.color }}
          />
          {renaming ? (
            <input
              ref={inputRef}
              defaultValue={cat.name}
              className="w-full bg-transparent text-ink"
              onBlur={(e) => commitName(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitName(e.currentTarget.value);
                if (e.key === "Escape") setRenaming(false);
              }}
            />
          ) : (
            <NavLink to={`/category/${cat.id}`} className="flex w-full items-center justify-between overflow-hidden whitespace-nowrap no-underline" draggable={false}>
              <div className="flex-[1_1_auto] overflow-hidden text-ellipsis">{cat.name}</div>
              {childCount > 0 && (
                <button
                  type="button"
                  aria-label={expanded ? "Collapse" : "Expand"}
                  onClick={(e) => {
                    e.preventDefault();
                    onToggle();
                  }}
                  className={cn("t12 mr-1 text-[10px] text-ink-2 opacity-50 hover:opacity-100", !expanded && "-rotate-90")}
                >
                  ▾
                </button>
              )}
              <div className="flex-[0_0_auto] text-ink-2 opacity-50">{count ? count : ""}</div>
            </NavLink>
          )}
          {depth === 0 && canNest && (
            <div
              ref={nest.setNodeRef}
              className={cn(
                "absolute top-0 -right-2.5 bottom-0 flex w-[30px] items-center justify-center rounded text-[10px] text-ink-2 transition-opacity",
                nestActive ? "border border-dashed border-[rgba(0,120,255,.5)] bg-[rgba(0,120,255,.2)] opacity-100" : "opacity-20",
              )}
            >
              {nestActive ? "→" : ""}
            </div>
          )}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className={menuContentClass}>
          <ContextMenu.Item className={menuItemClass} onSelect={() => navigate(`/category/${cat.id}`)}><RiLayoutGridLine /> Open category</ContextMenu.Item>
          <ContextMenu.Item className={menuItemClass} onSelect={() => navigate(`/category/${cat.id}#info`)}><RiPencilLine /> Category Info</ContextMenu.Item>
          <ContextMenu.Item className={menuItemClass} onSelect={() => useUI.getState().set({ addItemFor: cat.id })}><RiFileTextLine /> Add item</ContextMenu.Item>
          {depth === 0 && <ContextMenu.Item className={menuItemClass} onSelect={onAddSub}><RiAddLine /> Add subcategory</ContextMenu.Item>}
          <ContextMenu.Separator className={menuSeparatorClass} />
          <ContextMenu.Item className={menuItemClass} onSelect={() => setTimeout(() => setRenaming(true), 0)}><RiInputCursorMove /> Rename</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
