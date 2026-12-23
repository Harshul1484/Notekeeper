import { RiCursorFill, RiDragMove2Fill, RiEditBoxFill, RiHand, type RemixiconComponentType } from "@remixicon/react";
import { Modal } from "../ui/Modal";

const TIPS: { title: string; des: string; icon: RemixiconComponentType }[] = [
  { title: "Adding items", des: "Right-click on a free area on the canvas and select the type of item you want to add.", icon: RiCursorFill },
  { title: "Moving items", des: "You can move items by clicking and dragging them directly.", icon: RiDragMove2Fill },
  { title: "Editing items", des: "Click twice on the item label to edit the item.", icon: RiEditBoxFill },
  { title: "Moving the canvas", des: "Click and drag anywhere on the canvas while holding down the space key to move the canvas.", icon: RiHand },
];

export const tipsKey = (canvasId: string) => `notekeeper.canvas.tips.${canvasId}`;

/** "Before you use canvas" — shown on a canvas's first open and from the toolbar's info button. */
export function TipsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal label="Before you use canvas" onClose={onClose} className="max-w-[620px] rounded-[18px] bg-card p-[25px]">
      <h2 className="m-0 text-[17px] font-medium text-ink">Before you use canvas</h2>
      <p className="mt-2.5 mb-[13px] text-[15px] leading-[1.5] text-ink-2">The Canvas is a surface for collecting research, notes and media around specific topics you want to study.</p>
      <div className="max-h-[calc(85vh-200px)] flex-1 overflow-y-auto pb-10">
        <div className="mb-3 rounded-lg bg-bg p-2.5 text-[.9em] leading-[1.35] text-ink-2">
          *This is a preview release that may change significantly during development. Use only for testing until we remove this warning.
        </div>
        <div className="mt-5 flex flex-col gap-2.5">
          {TIPS.map((t) => (
            <div key={t.title} className="mb-[50px] flex border-t border-dashed border-line pt-2.5">
              <div className="flex-1">
                <div className="mb-0.5 font-medium">{t.title}</div>
                <div className="max-w-[80%] text-[.9em] leading-[1.4] text-ink-2">{t.des}</div>
              </div>
              {/* An illustration placeholder for each tip. */}
              <div className="flex h-[200px] w-[300px] min-w-[280px] items-center justify-center rounded-lg bg-bg text-ink-2">
                <t.icon className="h-10 w-10 opacity-50" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute bottom-0 left-0 flex w-full p-[5px]">
        <button type="button" onClick={onClose} className="t12 flex h-[46px] w-full items-center justify-center rounded-xl bg-primary text-[.9em] font-medium text-ink shadow-[0_-5px_10px_rgba(0,0,0,.1)] hover:bg-primary-hover">
          Understood
        </button>
      </div>
    </Modal>
  );
}
