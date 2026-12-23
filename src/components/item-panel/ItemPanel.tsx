import { RiChatNewFill, RiPencilFill } from "@remixicon/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { db } from "../../db/schema";
import { cn } from "../../lib/util";
import { ThreadChat } from "../ai/ThreadChat";
import { AnnotationsTab } from "./AnnotationsTab";
import { NotesTab } from "./NotesTab";

export type ItemPanelTab = "ask" | "note" | "annotations";

const TABS: { id: ItemPanelTab; label: string; icon: ReactNode }[] = [
  { id: "ask", label: "Ask AI", icon: <RiChatNewFill className="-mt-0.5 h-5 w-5" /> },
  { id: "note", label: "Notes", icon: <RiPencilFill className="h-4 w-4" /> },
  {
    id: "annotations",
    label: "Annotations",
    icon: (
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true">
        <circle cx="6" cy="6" r="5.5" />
        <circle cx="10.5" cy="10.5" r="5.5" stroke="var(--background-color)" strokeWidth="1.5" />
      </svg>
    ),
  },
];

/** Fired when an annotation card is clicked; the reader listens and scrolls to the highlight. */
export const FOCUS_ANNOTATION_EVENT = "research:focus-annotation";

/**
 * The item panel (Ask AI | Notes | Annotations) the desktop opens beside the reader, also at
 * /category/:c/item/:i/notes/:tab. With `tabHref` the tabs are links (standalone page), else buttons.
 */
export function ItemPanel({
  itemId,
  tab,
  onTabChange,
  tabHref,
  onFocusAnnotation,
}: {
  itemId: string;
  tab: ItemPanelTab;
  onTabChange: (t: ItemPanelTab) => void;
  tabHref?: (t: ItemPanelTab) => string;
  onFocusAnnotation?: (id: string) => void;
}) {
  const focus = (id: string) => {
    window.dispatchEvent(new CustomEvent(FOCUS_ANNOTATION_EVENT, { detail: { id } }));
    onFocusAnnotation?.(id);
  };
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto px-6">
      <nav className="sticky top-0 z-20 mx-auto -mt-[3px] mb-5 flex h-[38px] w-[calc(100%-12px)] shrink-0 overflow-hidden rounded-pill border border-line text-ink-2">
        {TABS.map((t) => {
          const active = t.id === tab;
          const cls = cn(
            "t12 flex w-full items-center justify-center gap-[9px] whitespace-nowrap border-r border-line px-4 text-[.9em] leading-none font-medium backdrop-blur-[6px] last:border-r-0",
            active ? "text-primary backdrop-brightness-[1.05]" : "backdrop-brightness-[1.01] hover:text-ink",
          );
          return tabHref ? (
            <Link key={t.id} to={tabHref(t.id)} replace aria-current={active ? "page" : undefined} className={cls}>
              {t.icon} {t.label}
            </Link>
          ) : (
            <button key={t.id} type="button" onClick={() => onTabChange(t.id)} aria-current={active ? "page" : undefined} className={cls}>
              {t.icon} {t.label}
            </button>
          );
        })}
      </nav>
      {tab === "ask" && (
        <div className="min-h-0 flex-1 px-0.5">
          <ThreadChat
            scope={{ item_id: itemId }}
            intro="You can ask anything related to this item, and our AI will provide you with the best possible answers."
            context={async () => {
              const item = await db.items.get(itemId);
              return `You are a research assistant. The user is reading: "${item?.title ?? ""}" (${item?.year ?? ""}).\nAbstract: ${item?.abstract ?? "n/a"}`;
            }}
          />
        </div>
      )}
      {tab === "note" && <NotesTab itemId={itemId} />}
      {tab === "annotations" && <AnnotationsTab itemId={itemId} onFocus={focus} />}
    </div>
  );
}
