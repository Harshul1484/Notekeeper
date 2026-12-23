import { RiAddCircleFill, RiCompassFill, RiIndeterminateCircleFill, RiInformationFill, RiSpyFill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { addNode, nodesOf } from "../../db/canvases";
import { putFile } from "../../db/repo";
import { isTypingTarget } from "../../lib/util";
import { AddCanvasItemDialog } from "./AddCanvasItemDialog";
import { CanvasMenu, type MenuAction } from "./CanvasMenu";
import { CanvasNode, type NodeMode } from "./CanvasNode";
import { TipsDialog, tipsKey } from "./TipsDialog";
import { initialView, pan, toScreen, toWorld, WORLD, zoomAt, type View } from "./view";

/** The pan/zoom surface with its nodes, right-click menu, bottom toolbar and debug overlay. */
export function CanvasSurface({ canvasId }: { canvasId: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const nodes = useLiveQuery(() => nodesOf(canvasId), [canvasId]) ?? [];
  const [view, setView] = useState<View | null>(null);
  const [sel, setSel] = useState<{ id: string; editing: boolean } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [space, setSpace] = useState(false);
  const [debug, setDebug] = useState(false);
  const [tips, setTips] = useState(() => !localStorage.getItem(tipsKey(canvasId)));
  const [pickItem, setPickItem] = useState<{ x: number; y: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingFile = useRef<{ x: number; y: number; video: boolean } | null>(null);

  const size = () => {
    const r = wrap.current!.getBoundingClientRect();
    return { w: r.width, h: r.height, left: r.left, top: r.top };
  };
  const reset = useCallback(() => {
    const { w, h } = size();
    setView(initialView(w, h));
  }, []);
  useEffect(reset, [reset]);

  // Wheel zooms around the cursor; a React onWheel can't preventDefault (passive), so bind natively.
  useEffect(() => {
    const el = wrap.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { left, top } = size();
      setView((v) => v && zoomAt(v, Math.exp(-e.deltaY * 0.0015), e.clientX - left, e.clientY - top));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Hold Space to pan by dragging.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === " " && !isTypingTarget(e.target)) {
        e.preventDefault();
        setSpace(true);
      }
    };
    const up = (e: KeyboardEvent) => e.key === " " && setSpace(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    setMenu(null);
    if (space) {
      e.preventDefault();
      let lx = e.clientX;
      let ly = e.clientY;
      const move = (ev: MouseEvent) => {
        // Deltas are taken before the updater runs: React may apply it after the next move.
        const dx = ev.clientX - lx;
        const dy = ev.clientY - ly;
        lx = ev.clientX;
        ly = ev.clientY;
        setView((v) => v && pan(v, dx, dy));
      };
      const stop = () => {
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", stop);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", stop);
      return;
    }
    if (!(e.target as HTMLElement).closest("[data-node]")) setSel(null);
  };

  const worldAt = (clientX: number, clientY: number) => {
    const { left, top } = size();
    return toWorld(view!, clientX - left, clientY - top);
  };

  const pick = async (a: MenuAction) => {
    const at = worldAt(menu!.x, menu!.y);
    setMenu(null);
    if (a === "note") await addNode(canvasId, "note", at.x, at.y);
    else if (a === "item") setPickItem(at);
    else {
      pendingFile.current = { ...at, video: a === "video" };
      fileInput.current!.accept = a === "video" ? "video/mp4,video/*" : "image/*";
      fileInput.current!.click();
    }
  };

  const onFile = async (file: File | undefined) => {
    const p = pendingFile.current;
    if (!file || !p) return;
    const src = await putFile(file);
    await addNode(canvasId, p.video ? "video" : "image", p.x, p.y, { src });
  };

  if (!view) return <div ref={wrap} className="h-full w-full" />;
  const { w, h } = wrap.current ? size() : { w: 0, h: 0 };
  const visible = nodes.filter((n) => {
    const a = toScreen(view, n.x, n.y);
    const b = toScreen(view, n.x + n.width, n.y + n.height + 31);
    return b.x > 0 && b.y > 0 && a.x < w && a.y < h;
  }).length;
  const zoom = (f: number) => setView((v) => v && zoomAt(v, f, w / 2, h / 2));

  return (
    <div
      ref={wrap}
      className={"canvas-dotgrid relative h-full w-full overflow-hidden " + (space ? "cursor-grab active:cursor-grabbing" : "")}
      // The dot grid lives on the viewport (the 100000px world is too large to rasterize a background) and follows the view transform.
      style={{ backgroundSize: `${24 * view.scale}px ${24 * view.scale}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
      onMouseDown={onMouseDown}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: WORLD, height: WORLD, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
        {nodes.map((n) => {
          const mode: NodeMode = sel?.id !== n.id ? "none" : sel.editing ? "editing" : "selected";
          return <CanvasNode key={n.id} node={n} scale={view.scale} mode={mode} panning={space} onSelect={(editing) => setSel({ id: n.id, editing })} />;
        })}
      </div>

      <div className="fixed bottom-0 left-0 z-[1000] flex w-screen items-center justify-center gap-2.5 px-[25px]">
        <div className="mb-[25px] flex h-[38px] items-center gap-[5px] rounded-pill bg-bg-2 px-[7px] text-[.9em] shadow-[0_0_0_1px_rgba(255,255,255,.2),0_1px_0_0_var(--background-color-secondary)]">
          <Tool label="Zoom in" onClick={() => zoom(1.2)}><RiAddCircleFill /></Tool>
          <Tool label="Zoom out" onClick={() => zoom(1 / 1.2)}><RiIndeterminateCircleFill /></Tool>
          <Tool label="Reset" onClick={reset}><RiCompassFill /></Tool>
          <div className="mx-[5px] h-[15px] w-px bg-line" />
          <Tool label="Info" onClick={() => setTips(true)}><RiInformationFill /></Tool>
          <Tool label="Debug" onClick={() => setDebug((d) => !d)}><RiSpyFill /></Tool>
        </div>
      </div>

      {debug && (
        <div className="fixed right-[5px] bottom-[5px] flex flex-col gap-1 rounded-[12px_7px_7px] bg-black/70 px-2.5 pt-[7px] pb-[5px] font-mono text-[12px] leading-[1.5] text-white uppercase">
          {(
            [
              ["Rendered nodes", String(visible)],
              ["Nodes", String(nodes.length)],
              ["Scale", view.scale.toFixed(2)],
              ["X", view.x.toFixed(2)],
              ["Y", view.y.toFixed(2)],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-10">
              {k}
              <div>{v}</div>
            </div>
          ))}
        </div>
      )}

      {menu && <CanvasMenu x={menu.x} y={menu.y} onPick={pick} onClose={() => setMenu(null)} />}
      {tips && (
        <TipsDialog
          onClose={() => {
            localStorage.setItem(tipsKey(canvasId), "1");
            setTips(false);
          }}
        />
      )}
      {pickItem && (
        <AddCanvasItemDialog
          onClose={() => setPickItem(null)}
          onPick={async (item) => {
            setPickItem(null);
            await addNode(canvasId, "item", pickItem.x, pickItem.y, { itemId: item.id });
          }}
        />
      )}
      <input ref={fileInput} type="file" className="hidden" onChange={(e) => void onFile(e.target.files?.[0]).then(() => (e.target.value = ""))} />
    </div>
  );
}

function Tool({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onMouseDown={(e) => e.stopPropagation()} onClick={onClick} className="flex items-center justify-center rounded-pill text-ink-2 transition-colors duration-200 hover:text-ink [&>svg]:h-[26px] [&>svg]:w-[26px] active:[&>svg]:scale-95">
      {children}
    </button>
  );
}
