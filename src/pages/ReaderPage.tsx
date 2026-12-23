import { RiExternalLinkLine, RiFileCopyFill, RiFileList2Fill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { ItemPanel, type ItemPanelTab } from "../components/item-panel/ItemPanel";
import { WindowFrame } from "../components/layout/WindowFrame";
import { roundButton } from "../components/layout/TopNav";
import { ItemInfoPopover } from "../components/library/ItemInfoPopover";
import { Reader } from "../components/reader/Reader";
import { Tooltip } from "../components/ui/Tooltip";
import { touchRecent } from "../db/repo";
import { db } from "../db/schema";
import { usePageColor } from "../lib/pageColor";
import { cn } from "../lib/util";

/** `/category/:categoryId/item/:itemId` — the reader window (desktop: 800×844, no sidebar). */
export function ReaderPage() {
  const { itemId = "" } = useParams();
  const item = useLiveQuery(() => db.items.get(itemId), [itemId]);
  const attachments = useLiveQuery(() => db.attachments.where("item_id").equals(itemId).toArray(), [itemId]);
  const [panel, setPanel] = useState(false);
  const [tab, setTab] = useState<ItemPanelTab>("ask");
  const pdf = attachments?.find((a) => a.type === "application/pdf" && a.file_path);
  const web = attachments?.find((a) => a.type === "text/html")?.url || item?.link;
  usePageColor(item?.color);

  useEffect(() => {
    if (itemId) void touchRecent(itemId);
  }, [itemId]);

  // Reading time: +10 s every 10 s while the tab is visible.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void db.items.where("id").equals(itemId).modify((i) => void (i.time_spent += 10));
    }, 10_000);
    return () => clearInterval(t);
  }, [itemId]);

  const right = (
    <>
      <Tooltip label="Notes" side="bottom">
        <button type="button" aria-label="Notes" aria-pressed={panel} onClick={() => setPanel((p) => !p)} className={cn(roundButton, "h-[26px] w-[26px]", panel && "border-primary text-ink")}>
          <RiFileCopyFill className="h-[15px] w-[15px]" />
        </button>
      </Tooltip>
      <ItemInfoPopover itemId={itemId}>
        <button type="button" aria-label="Item info" className={roundButton}>
          <RiFileList2Fill className="h-[15px] w-[15px]" />
        </button>
      </ItemInfoPopover>
    </>
  );

  return (
    <WindowFrame crumb={item?.title} right={right}>
      <div className="-mt-[59px] flex h-screen">
        <div className="relative h-full min-w-0 flex-1">
          {item && pdf ? (
            <Reader key={item.id} item={item} fileId={pdf.file_path} />
          ) : item && web ? (
            <WebView url={web} />
          ) : item ? (
            <div className="flex h-full items-center justify-center text-ink-2">No document attached to this item.</div>
          ) : null}
        </div>
        {panel && (
          <aside className="h-full w-[651px] shrink-0 border-l border-line bg-bg pt-[59px]">
            <ItemPanel itemId={itemId} tab={tab} onTabChange={setTab} />
          </aside>
        )}
      </div>
    </WindowFrame>
  );
}

/** Webpage items: the saved link in a frame with a way out when the site refuses framing. */
function WebView({ url }: { url: string }) {
  return (
    <div className="flex h-full flex-col pt-[59px]">
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-2 text-[13px] text-ink-2">
        <span className="truncate">{url}</span>
        <a href={url} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 font-medium text-primary hover:text-primary-hover">
          Open externally <RiExternalLinkLine className="h-3.5 w-3.5" />
        </a>
      </div>
      <iframe src={url} title="Webpage" className="min-h-0 w-full flex-1 bg-white" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" />
    </div>
  );
}
