import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RiArrowLeftSLine, RiArrowRightSLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { ItemCard } from "../components/library/ItemCard";
import { ItemMenu } from "../components/library/ItemMenu";
import { ItemRow } from "../components/library/ItemRow";
import { useItemMeta, type ItemMeta } from "../components/library/useItemMeta";
import { reorderReadingList } from "../db/items";
import { db, type Item } from "../db/schema";
import { cn } from "../lib/util";

/** `/reading-list` — "Continue" carousel of queued items already opened, then the numbered, draggable queue. */
export function ReadingListPage() {
  const items = useLiveQuery(async () => {
    const rows = await db.reading_list.orderBy("list_order").filter((r) => !r.finished_at).toArray();
    const found = await db.items.bulkGet(rows.map((r) => r.item_id));
    return found.filter((i): i is Item => !!i && !i.deleted_at);
  }, []);
  const meta = useItemMeta(items ?? []);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  if (!items) return null;
  if (items.length === 0) {
    return (
      <div className="h-full w-full">
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 rounded-[17px] bg-wash text-center leading-none text-ink-2 select-none">
          <div className="text-[3em]">📑</div>
          <div>Your reading list is empty</div>
        </div>
      </div>
    );
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = items.map((i) => i.id);
    void reorderReadingList(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  const started = items.filter((i) => meta?.lastViewed[i.id]).sort((a, b) => meta!.lastViewed[b.id].localeCompare(meta!.lastViewed[a.id]));
  return (
    <div className="w-full">
      {started.length > 0 && <Continue items={started} meta={meta} />}
      <div className="pb-[30px]">
        <div className="mx-2.5 my-5 flex items-center justify-between gap-5 text-[.95em] font-[450] whitespace-nowrap">
          Your queue
          <div className="h-px w-full bg-bg-2" />
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col gap-[5px]">
              {items.map((item, i) => <Row key={item.id} item={item} index={i} meta={meta} />)}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

function Row({ item, index, meta }: { item: Item; index: number; meta?: ItemMeta }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="flex cursor-grab items-center active:cursor-grabbing" {...attributes}>
      <div {...listeners} className="t12 mr-3 ml-0.5 flex h-[30px] w-[30px] min-w-[30px] flex-[0_0_30px] items-center justify-center rounded-pill bg-bg-2 text-[.9em] font-medium text-ink-2 hover:scale-105 hover:bg-bg-3 hover:text-ink active:scale-95">
        {index + 1}
      </div>
      <div className="flex-grow">
        <ItemMenu item={item}>
          <ItemRow item={item} meta={meta} compact />
        </ItemMenu>
      </div>
    </div>
  );
}

function Continue({ items, meta }: { items: Item[]; meta?: ItemMeta }) {
  const list = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);
  const el = list.current;
  const canRight = !!el && left < el.scrollWidth - el.clientWidth - 1;
  const scroll = (dir: 1 | -1) => el?.scrollBy({ left: dir * 248, behavior: "smooth" });
  const arrow = "t12 z-[1] flex h-8 w-[46px] cursor-pointer items-center justify-center rounded-xl bg-bg-2 text-ink-2 opacity-60 hover:bg-bg-3 hover:text-ink active:bg-bg-2 [&>svg]:h-3.5 [&>svg]:w-3.5";
  return (
    <div className="relative h-[365px] w-full">
      <div className="absolute w-[calc(100%+25px)] p-1">
        <div className="mx-2.5 mb-[7px] flex items-center justify-between gap-[15px] text-[.95em] font-[450]">
          Continue
          <div className="my-5 h-px w-full bg-bg-2" />
          <div className="flex gap-[5px]">
            <button type="button" aria-label="Scroll left" onClick={() => scroll(-1)} className={cn(arrow, left > 0 && "opacity-100")}><RiArrowLeftSLine /></button>
            <button type="button" aria-label="Scroll right" onClick={() => scroll(1)} className={cn(arrow, canRight && "opacity-100")}><RiArrowRightSLine /></button>
          </div>
        </div>
        <div ref={list} onScroll={() => setLeft(list.current?.scrollLeft ?? 0)} className="mb-5 flex snap-x snap-mandatory overflow-x-auto scroll-smooth pt-[5px] pr-[22px] pb-0.5 pl-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item) => (
            <div key={item.id} className="mr-[18px] w-[230px] flex-none snap-start">
              <ItemCard item={item} meta={meta} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
