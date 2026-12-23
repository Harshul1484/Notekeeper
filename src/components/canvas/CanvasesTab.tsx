import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate, type NavigateFunction } from "react-router";
import { db, type CanvasNode } from "../../db/schema";
import { canvasesIn, createCanvas } from "../../db/canvases";
import { relativeDay } from "../ai/ThreadChat";
import { Sep, TabEmpty, TabHead } from "../notebooks/NotebooksTab";

export async function createCanvasAndOpen(categoryId: string, navigate: NavigateFunction) {
  const canvas = await createCanvas(categoryId);
  navigate(`/category/${categoryId}/canvas/${canvas.id}`);
}

export function CanvasesTab({ categoryId }: { categoryId: string }) {
  const navigate = useNavigate();
  const canvases = useLiveQuery(() => canvasesIn(categoryId), [categoryId]);
  const nodesByCanvas = useLiveQuery(async () => {
    const groups: Record<string, CanvasNode[]> = {};
    for (const n of await db.canvas_nodes.toArray()) (groups[n.canvas_id] ??= []).push(n);
    return groups;
  }, []);
  if (!canvases || !nodesByCanvas) return null;

  return (
    <div className="flex w-full flex-col">
      <TabHead label={`Canvases (${canvases.length})`} onCreate={() => createCanvasAndOpen(categoryId, navigate)} />
      {canvases.length === 0 && <TabEmpty>Make canvases to visualize papers, annotations and notes on one surface.</TabEmpty>}
      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-[7px] pb-5">
        {canvases.map((c) => {
          const nodes = nodesByCanvas[c.id] ?? [];
          const n = nodes.length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => navigate(`/category/${categoryId}/canvas/${c.id}`)}
              className="t12 relative flex h-[65px] w-full items-center justify-between gap-2 overflow-hidden rounded-[10px] bg-card p-[5px] text-left text-ink hover:bg-bg-3"
            >
              <div className="flex items-center gap-1">
                <CanvasThumb nodes={nodes} />
                <div className="p-2.5">
                  <div className="font-serif text-[1.05em] leading-[1.18] font-medium whitespace-nowrap">{c.name}</div>
                  <div className="flex items-center gap-1.5 text-[.8em] text-ink-2">
                    {n === 0 ? "Empty" : `${n} nodes`} <Sep /> {relativeDay(c.updated_at)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Miniature of the canvas: its node rectangles fitted into the tile, like the desktop's row preview. */
function CanvasThumb({ nodes }: { nodes: CanvasNode[] }) {
  const W = 70, H = 54;
  if (nodes.length === 0) return <div className="h-[54px] w-[70px] shrink-0 rounded-[6px] bg-line" />;
  const minX = Math.min(...nodes.map((n) => n.x)), minY = Math.min(...nodes.map((n) => n.y));
  const maxX = Math.max(...nodes.map((n) => n.x + n.width)), maxY = Math.max(...nodes.map((n) => n.y + n.height));
  const s = Math.min((W * 0.72) / Math.max(1, maxX - minX), (H * 0.72) / Math.max(1, maxY - minY));
  const ox = (W - (maxX - minX) * s) / 2, oy = (H - (maxY - minY) * s) / 2;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0 rounded-[6px] bg-line" aria-hidden="true">
      {nodes.map((n) => (
        <rect key={n.id} x={ox + (n.x - minX) * s} y={oy + (n.y - minY) * s} width={Math.max(4, n.width * s)} height={Math.max(4, n.height * s)} rx={1.5} fill="var(--background-color-secondary)" />
      ))}
    </svg>
  );
}
