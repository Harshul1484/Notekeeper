import { RiLightbulbFill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate, useParams } from "react-router";
import { db } from "../db/schema";
import { FOCUS_ANNOTATION_EVENT, ItemPanel, type ItemPanelTab } from "../components/item-panel/ItemPanel";
import { WindowFrame } from "../components/layout/WindowFrame";
import { roundButton } from "../components/layout/TopNav";
import { Tooltip } from "../components/ui/Tooltip";
import { cn } from "../lib/util";
import { usePageColor } from "../lib/pageColor";

/** `/category/:categoryId/item/:itemId/notes/:tab?` — the item panel as its own window (can sit beside the reader). */
export function ItemPanelPage() {
  const { categoryId = "", itemId = "", tab = "ask" } = useParams();
  const navigate = useNavigate();
  const item = useLiveQuery(() => db.items.get(itemId), [itemId]);
  usePageColor(item?.color);
  const base = `/category/${categoryId}/item/${itemId}`;

  /** Opened as a popup: hand over to the reader window (and focus its annotation); otherwise go to the reader ourselves. */
  const openReader = (annotationId?: string) => {
    try {
      const opener = window.opener as Window | null;
      if (opener && !opener.closed) {
        if (annotationId) opener.dispatchEvent(new CustomEvent(FOCUS_ANNOTATION_EVENT, { detail: { id: annotationId } }));
        opener.focus();
        return;
      }
    } catch {
      /* cross-origin opener: fall through */
    }
    navigate(annotationId ? `${base}#annotation=${annotationId}` : base);
  };

  return (
    <WindowFrame
      crumb={item?.title}
      right={
        <Tooltip label="Open item">
          <button type="button" onClick={() => openReader()} className={cn(roundButton, "h-[30px] w-[30px]")} aria-label="Open item">
            <RiLightbulbFill className="h-[13px] w-[13px]" />
          </button>
        </Tooltip>
      }
    >
      <div className="mx-auto h-full w-full max-w-[651px]">
        <ItemPanel itemId={itemId} tab={tab as ItemPanelTab} onTabChange={(t) => navigate(`${base}/notes/${t}`, { replace: true })} tabHref={(t) => `${base}/notes/${t}`} onFocusAnnotation={openReader} />
      </div>
    </WindowFrame>
  );
}
