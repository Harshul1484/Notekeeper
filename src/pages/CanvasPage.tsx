import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { db } from "../db/schema";
import { updateCanvas } from "../db/canvases";
import { CanvasSurface } from "../components/canvas/CanvasSurface";
import { WindowFrame } from "../components/layout/WindowFrame";
import { Field, InfoPopover, TextArea, TextField } from "../components/notebooks/InfoPopover";

/** `/category/:categoryId/canvas/:canvasId` — the canvas window. `#info` opens the info popover. */
export function CanvasPage() {
  const { categoryId = "", canvasId = "" } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const canvas = useLiveQuery(() => db.canvases.get(canvasId), [canvasId]);
  const category = useLiveQuery(() => db.categories.get(categoryId), [categoryId]);
  const counts = useLiveQuery(
    async () => ({ nodes: await db.canvas_nodes.where("canvas_id").equals(canvasId).count(), edges: await db.canvas_edges.where("canvas_id").equals(canvasId).count() }),
    [canvasId],
  );

  useEffect(() => {
    if (canvas === null) navigate(`/category/${categoryId}`, { replace: true });
  }, [canvas, categoryId, navigate]);

  if (!canvas) return null;
  return (
    <WindowFrame
      crumb={canvas.name}
      right={
        <InfoPopover
          tooltip="Canvas info"
          title={canvas.name || "Untitled Canvas"}
          right={`${counts?.nodes ?? 0} Nodes, ${counts?.edges ?? 0} Edges`}
          created_at={canvas.created_at}
          updated_at={canvas.updated_at}
          defaultOpen={hash === "#info"}
        >
          <Field label="Canvas name">
            <TextField defaultValue={canvas.name} placeholder="My Canvas" onChange={(e) => void updateCanvas(canvas.id, { name: e.target.value })} />
          </Field>
          <Field label="Category">
            <TextField value={category?.name ?? ""} readOnly disabled />
          </Field>
          <Field label="Description">
            <TextArea defaultValue={canvas.description ?? ""} placeholder="Describe your canvas..." onChange={(e) => void updateCanvas(canvas.id, { description: e.target.value || null })} />
          </Field>
        </InfoPopover>
      }
    >
      <div className="-mt-[59px] h-[calc(100%+59px)] w-full">
        <CanvasSurface canvasId={canvas.id} />
      </div>
    </WindowFrame>
  );
}
