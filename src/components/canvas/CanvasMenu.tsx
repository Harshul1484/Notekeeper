import { RiBook2Fill, RiClapperboardFill, RiFileTextFill, RiImageFill, RiMindMap, RiQuestionAnswerFill, RiSparkling2Fill, type RemixiconComponentType } from "@remixicon/react";
import { useEffect, type ReactNode } from "react";

export type MenuAction = "note" | "image" | "video" | "item";

interface Props {
  x: number;
  y: number;
  onPick: (a: MenuAction) => void;
  onClose: () => void;
}

/** The beige right-click menu of the canvas, fixed at the cursor. */
export function CanvasMenu({ x, y, onPick, onClose }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", onClose);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("mousedown", onClose);
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);

  return (
    <div
      role="menu"
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="anim-rise fixed z-[10000] flex max-h-[290px] w-[210px] flex-col overflow-y-auto rounded-xl border border-line bg-card p-[5px] [scrollbar-width:none]"
      style={{ left: Math.min(x, window.innerWidth - 220), top: Math.min(y, window.innerHeight - 360), boxShadow: "var(--shadow-modal)" }}
    >
      <Sub>Add new card</Sub>
      <Item icon={RiFileTextFill} onClick={() => onPick("note")}>Note</Item>
      <Item icon={RiImageFill} onClick={() => onPick("image")}>Image</Item>
      <Item icon={RiClapperboardFill} onClick={() => onPick("video")}>Video</Item>
      <Divider />
      <Sub>Add from library</Sub>
      <Item icon={RiBook2Fill} onClick={() => onPick("item")}>Item</Item>
      <Divider />
      <Sub>
        Notekeeper AI <span className="inline-flex leading-none text-purple">Coming soon!</span>
      </Sub>
      <Item icon={RiQuestionAnswerFill} disabled>Ask a question</Item>
      <Item icon={RiSparkling2Fill} disabled>Explore an idea</Item>
      <Item icon={RiMindMap} disabled>Create topic map</Item>
    </div>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <div className="flex items-center justify-between px-[5px] font-mono text-[12px] text-ink-2 uppercase opacity-75">{children}</div>;
const Divider = () => <div className="mx-auto my-[7px] h-px w-[calc(100%-5px)] flex-[0_0_1px] bg-line opacity-50" />;

function Item({ icon: Icon, children, disabled, onClick }: { icon: RemixiconComponentType; children: ReactNode; disabled?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex items-center rounded-lg px-1.5 py-[3px] text-[14px] leading-6 font-[450] text-ink transition-all duration-150 hover:bg-bg-3 disabled:opacity-50 disabled:hover:bg-transparent"
    >
      <Icon className="mr-2 h-[18px] w-[18px]" />
      {children}
    </button>
  );
}
