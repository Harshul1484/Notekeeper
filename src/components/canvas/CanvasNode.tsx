import { RiCloseLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useNavigate } from "react-router";
import { db, type CanvasNode as NodeRow } from "../../db/schema";
import { deleteNode, updateNode } from "../../db/canvases";
import { getFile } from "../../db/repo";
import { cn } from "../../lib/util";
import { RichEditor } from "../notebooks/RichEditor";
import { authorsOf } from "../notebooks/SourcesPanel";

export type NodeMode = "none" | "selected" | "editing";

interface Props {
  node: NodeRow;
  scale: number;
  mode: NodeMode;
  /** Space is held: the surface pans, cards don't react. */
  panning: boolean;
  onSelect: (editing: boolean) => void;
}

/** Tracks a mouse drag until release, reporting world-space deltas. */
function track(e: ReactMouseEvent, scale: number, onMove: (dx: number, dy: number) => void, onEnd: (moved: boolean) => void) {
  e.stopPropagation();
  const sx = e.clientX;
  const sy = e.clientY;
  let moved = false;
  const move = (ev: MouseEvent) => {
    const dx = (ev.clientX - sx) / scale;
    const dy = (ev.clientY - sy) / scale;
    if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 3) moved = true;
    if (moved) onMove(dx, dy);
  };
  const up = () => {
    window.removeEventListener("mousemove", move);
    window.removeEventListener("mouseup", up);
    onEnd(moved);
  };
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", up);
}

/** One absolutely positioned card on the canvas: header tag + × , content box, resize handle. */
export function CanvasNode({ node, scale, mode, panning, onSelect }: Props) {
  const [box, setBox] = useState({ x: node.x, y: node.y, width: node.width, height: node.height });
  useEffect(() => setBox({ x: node.x, y: node.y, width: node.width, height: node.height }), [node.x, node.y, node.width, node.height]);
  const editing = mode === "editing";
  const tag = node.type;

  const startMove = (e: ReactMouseEvent) => {
    if (e.button !== 0 || panning) return;
    const origin = box;
    let next = origin;
    track(
      e,
      scale,
      (dx, dy) => {
        next = { ...origin, x: origin.x + dx, y: origin.y + dy };
        setBox(next);
      },
      (moved) => {
        if (moved) void updateNode(node.id, { x: next.x, y: next.y });
        else onSelect(mode === "selected");
      },
    );
  };

  const startResize = (e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    const origin = box;
    let next = origin;
    track(
      e,
      scale,
      (dx, dy) => {
        next = { ...origin, width: Math.max(100, origin.width + dx), height: Math.max(60, origin.height + dy) };
        setBox(next);
      },
      (moved) => moved && void updateNode(node.id, { width: next.width, height: next.height }),
    );
  };

  return (
    <div
      data-node
      className={cn("absolute top-0 left-0 flex flex-col gap-[5px]", !editing && "cursor-move select-none")}
      style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.width, height: box.height }}
      onMouseDown={editing ? undefined : startMove}
    >
      <div className="flex h-[26px] max-h-[26px] items-center justify-between gap-5 font-mono text-[14px] uppercase select-none" onMouseDown={editing ? startMove : undefined}>
        <div className={cn("flex h-[26px] cursor-default items-center justify-center rounded-lg bg-bg-2 px-[7px] font-medium active:bg-bg-3", editing && "bg-primary text-white")}>{tag}</div>
        {editing && (
          <button
            type="button"
            aria-label="Remove"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => void deleteNode(node.id)}
            className="t12 flex h-[26px] w-[50px] items-center justify-center rounded-pill bg-bg-2 leading-none hover:bg-bg-3"
          >
            <RiCloseLine className="h-2.5 w-2.5" />
          </button>
        )}
      </div>
      <div
        className="relative min-h-0 flex-1 overflow-hidden bg-bg"
        style={{ border: `${editing ? 2 : 1}px solid ${mode === "none" ? "transparent" : "var(--primary-color)"}` }}
      >
        <NodeContent node={node} />
        {!editing && <div className="absolute inset-0 z-[2] cursor-move" />}
      </div>
      {mode === "selected" && <div onMouseDown={startResize} className="absolute right-0 bottom-0 z-[100] h-[15px] w-[15px] cursor-se-resize bg-primary" />}
    </div>
  );
}

function NodeContent({ node }: { node: NodeRow }) {
  const navigate = useNavigate();
  const save = useCallback((text: string) => void updateNode(node.id, { content: { ...node.content, text } }), [node.id, node.content]);
  if (node.type === "item") return <ItemCard itemId={node.content.itemId ?? ""} onOpen={(c, i) => navigate(`/category/${c}/item/${i}`)} />;
  if (node.type === "image" || node.type === "video") return <Media fileId={node.content.src ?? ""} video={node.type === "video"} />;
  return (
    <div className="h-full overflow-y-auto border border-line bg-bg-2 p-3">
      <RichEditor content={node.content.text ?? ""} onChange={save} placeholder="" className="min-h-[300px] text-[15px]" />
    </div>
  );
}

/** Compact library card (the shared ItemCard isn't available yet); grey so it reads as an embedded item. */
function ItemCard({ itemId, onOpen }: { itemId: string; onOpen: (categoryId: string, itemId: string) => void }) {
  const data = useLiveQuery(async () => {
    const item = await db.items.get(itemId);
    if (!item) return null;
    return { item, category: await db.categories.get(item.category_id), authors: await authorsOf(itemId) };
  }, [itemId]);
  if (!data) return <div className="p-3 text-[13px] text-ink-2">Item no longer in the library.</div>;
  const { item, category, authors } = data;
  return (
    <div className="h-full overflow-y-auto">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(item.category_id, item.id)}
        className="flex h-[295px] cursor-pointer flex-col justify-between gap-2 rounded-[9px_20px_20px_9px] border border-dashed border-black/20 bg-[#ddd] p-2.5 text-[rgba(20,20,20,.9)] shadow-[inset_0_0_0_2px_rgba(255,255,255,.5)]"
      >
        <div>
          <div className="flex items-center gap-1.5 overflow-hidden text-[12.5px] whitespace-nowrap text-black/60">
            <span className="rounded-pill bg-[#eee] px-1.5 py-0.5 font-medium">
              {item.views === 0 && "NEW • "}
              {item.year ?? "n.d."}
            </span>
            <span className="truncate">{category?.name}</span>
          </div>
          <div className="mt-2.5 font-serif text-[1.15em] leading-[1.25] font-semibold">{item.title}</div>
          {authors && <div className="mt-2.5 line-clamp-4 text-[12.5px] leading-[1.4] text-black/60">{authors}</div>}
        </div>
        <div className="text-[12px] text-black/50">{item.type}</div>
      </div>
    </div>
  );
}

function Media({ fileId, video }: { fileId: string; video: boolean }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    void getFile(fileId).then((f) => {
      if (f) setUrl((u = URL.createObjectURL(f.blob)));
    });
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [fileId]);
  if (!url) return null;
  return video ? <video src={url} controls className="h-full w-full bg-black" /> : <img src={url} alt="" draggable={false} className="h-full w-full object-contain" />;
}
