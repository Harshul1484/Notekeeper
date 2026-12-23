import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RiAddLine, RiPlayFill, RiVoiceprintFill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import type { ReactNode } from "react";
import { addToListenQueue, clearPlayed, reorderListenQueue } from "../db/playlist";
import { db, type Item, type PlaylistEntry } from "../db/schema";
import { estimateDuration, formatTime } from "../lib/audio";
import { cn } from "../lib/util";
import { usePlayer } from "../store/player";
import { QueueRow } from "../components/listen/QueueRow";

/** `/listen` — the audio-summary queue: Up next (sortable), Played, and other items with summaries. */
export function ListenPage() {
  const data = useLiveQuery(async () => {
    const queue = await db.playlist.orderBy("queue_order").toArray();
    const queued = new Set(queue.map((q) => q.item_id));
    const more = (await db.items.filter((i) => i.audio_summary === 1 && !i.deleted_at && !queued.has(i.id)).reverse().sortBy("created_at")).slice(0, 12);
    const items = new Map<string, Item>();
    for (const i of [...(await db.items.bulkGet([...queued])), ...more]) if (i) items.set(i.id, i);
    const cats = new Map((await db.categories.toArray()).map((c) => [c.id, c]));
    const links = await db.items_authors.where("item_id").anyOf([...items.keys()]).toArray();
    const authors = new Map((await db.authors.bulkGet(links.map((l) => l.author_id))).map((a) => [a?.id, a]));
    const authorsOf = new Map<string, string>();
    for (const l of links) {
      const a = authors.get(l.author_id);
      if (a) authorsOf.set(l.item_id, [authorsOf.get(l.item_id), `${a.first_name} ${a.last_name}`.trim()].filter(Boolean).join(", "));
    }
    return { queue, more, items, cats, authorsOf };
  }, []);
  const current = usePlayer((s) => s.current);
  const playing = usePlayer((s) => s.playing);
  const play = usePlayer((s) => s.play);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  if (!data) return null;
  const { queue, more, items, cats, authorsOf } = data;
  const upNext = queue.filter((q) => !q.played_at);
  const played = queue.filter((q) => q.played_at);

  if (queue.length === 0 && more.length === 0) {
    return (
      <div className="flex h-full w-full flex-col pb-[10px]">
        <div className="flex h-full w-full flex-col items-center justify-center rounded-[17px] bg-wash text-center leading-none text-ink-2 select-none">
          <div className="flex flex-grow flex-col items-center justify-center gap-[14px]">
            <div className="text-[3em]"><RiVoiceprintFill className="h-10 w-10" /></div>
            <div className="font-medium">Your listen queue is empty</div>
            <div className="max-w-[400px] text-[.9em] leading-[1.6] text-ink-2">To get started generate audio summaries for your items and add them to your listen queue.</div>
          </div>
          <div className="flex items-center gap-1 p-[23px] text-[.8em] text-ink-2">Audio summaries are generated with your own AI and read aloud by your browser</div>
        </div>
      </div>
    );
  }

  const row = (entry: PlaylistEntry | Item, right: ReactNode, handle?: Parameters<typeof QueueRow>[0]["handle"]) => {
    const id = "item_id" in entry ? entry.item_id : entry.id;
    const item = items.get(id);
    if (!item) return <div className="flex min-h-[50px] w-full items-center truncate rounded-[9px] bg-card px-[14px] text-[.85em] text-ink-2">Missing item</div>;
    return <QueueRow item={item} category={cats.get(item.category_id)} authors={authorsOf.get(id) ?? ""} right={right} handle={handle} />;
  };
  const playButton = (id: string) => {
    const item = items.get(id);
    const active = id === current && playing;
    return (
      <button
        type="button"
        onClick={() => void play(id)}
        className={cn(
          "flex flex-none items-center gap-[5px] rounded-pill px-3 py-[9px] text-[.9em] leading-none font-semibold whitespace-nowrap transition-all duration-150 active:scale-[.97]",
          active ? "bg-ink text-bg hover:brightness-[1.08]" : "bg-bg-2 text-ink-2 hover:bg-bg-3 hover:text-ink",
        )}
      >
        <RiPlayFill className="h-3 w-3" />
        <span>{item?.ai_summary ? formatTime(estimateDuration(item.ai_summary)) : "Listen"}</span>
      </button>
    );
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = upNext.findIndex((q) => q.item_id === active.id);
    const to = upNext.findIndex((q) => q.item_id === over.id);
    if (from < 0 || to < 0) return;
    void reorderListenQueue([...arrayMove(upNext, from, to), ...played].map((q) => q.item_id));
  };

  return (
    <div className={cn("flex w-full flex-col", current && "pb-[80px]")}>
      <div className="pb-[10px]">
        <SectionTitle>Up next</SectionTitle>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={upNext.map((q) => q.item_id)} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col">
              {upNext.map((q) => (
                <SortableItem key={q.item_id} id={q.item_id}>
                  {(handle) => row(q, playButton(q.item_id), handle)}
                </SortableItem>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
      {played.length > 0 && (
        <div className="mt-[18px]">
          <SectionTitle
            action={
              <button type="button" onClick={() => void clearPlayed()} className="rounded-md px-2 py-1 text-[.85em] whitespace-nowrap text-ink-2 transition-all duration-150 hover:bg-bg-2 hover:text-ink">
                Clear
              </button>
            }
          >
            Played
          </SectionTitle>
          <div className="flex flex-col">
            {played.map((q) => (
              <div key={q.item_id} className="flex w-full flex-col py-[5px] pr-[10px] pl-[2px]">{row(q, playButton(q.item_id))}</div>
            ))}
          </div>
        </div>
      )}
      {more.length > 0 && (
        <div className="mt-[18px]">
          <SectionTitle>More audio summaries</SectionTitle>
          <div className="flex flex-col">
            {more.map((item) => (
              <div key={item.id} className="flex w-full flex-col py-[5px] pr-[10px] pl-[2px]">
                {row(
                  item,
                  <button
                    type="button"
                    onClick={() => void addToListenQueue(item.id)}
                    className="flex flex-none items-center justify-center gap-[5px] rounded-pill bg-bg-2 px-3 py-[9px] text-[.9em] leading-none font-semibold whitespace-nowrap text-ink-2 transition-all duration-150 hover:bg-bg-3 hover:text-ink active:scale-[.97]"
                  >
                    <RiAddLine className="h-3 w-3" />
                    Add
                  </button>,
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mt-[7px] mb-[10px] text-center text-[.8em] text-ink-2">Audio summaries are AI-generated and may make mistakes. Check important information.</div>
    </div>
  );
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-[10px] mb-[10px] flex items-center justify-between gap-5 text-[.95em] font-[450] whitespace-nowrap">
      {children}
      <div className="h-px w-full bg-bg-2" />
      {action}
    </div>
  );
}

function SortableItem({ id, children }: { id: string; children: (handle: Record<string, unknown>) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("flex w-full flex-col py-[5px] pr-[10px] pl-[2px]", isDragging && "z-10 opacity-80")}>
      {children({ ...attributes, ...listeners, "data-handle": "" })}
    </div>
  );
}
