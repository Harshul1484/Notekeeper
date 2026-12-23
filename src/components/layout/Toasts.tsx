import { RiSparklingLine } from "@remixicon/react";
import { useUI, type ToastType } from "../../store/ui";
import { cn } from "../../lib/util";

const DOT: Record<ToastType, string> = {
  info: "bg-[#05f]",
  warning: "bg-[#daa520]",
  waiting: "bg-[#daa520] animate-pulse",
  thinking: "bg-[purple] animate-pulse",
  success: "bg-[#0b0]",
  failed: "bg-[red]",
  pro: "",
};

/** Bottom-right notification stack; click a toast to dismiss it. */
export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div className="group pointer-events-none fixed right-[10px] bottom-[17px] z-[200] flex w-full flex-col items-end justify-end px-1.5">
      <div className="t12 z-[1] flex w-[320px] max-w-[320px] items-center justify-center text-center opacity-0 group-hover:mb-1.5 group-hover:opacity-100">
        <div className="rounded-pill bg-black/50 px-2.5 py-[5px] text-[12px] font-[450] text-white backdrop-blur-[6px]">Click on notification to dismiss</div>
      </div>
      {toasts.length > 0 && (
        <div className="anim-slide-in pointer-events-auto flex max-h-[70vh] w-[320px] max-w-[320px] flex-col overflow-hidden overflow-y-auto rounded-xl bg-card shadow-[0_0_0_1px_rgba(0,0,0,.1),0_5px_12px_rgba(0,0,0,.1)] backdrop-blur-[6px]">
          {toasts.map((t, i) => (
            <div
              key={t.id}
              onClick={() => dismiss(t.id)}
              className={cn(
                "flex cursor-pointer items-start gap-[7px] p-2 text-[.85rem] leading-[1.4] transition-opacity hover:opacity-70",
                i < toasts.length - 1 && "border-b border-black/10",
              )}
            >
              <div className="mt-0.5 flex flex-[0_0_20px] items-center justify-center">
                {t.type === "pro" ? (
                  <RiSparklingLine className="h-[15px] w-[15px] text-purple" />
                ) : (
                  <div className={cn("h-3 w-3 min-h-3 min-w-3 rounded-pill", DOT[t.type])} />
                )}
              </div>
              <div>
                <div className="text-ink">{t.title}</div>
                {t.text && <div className="text-[.92em] font-normal text-ink-2">{t.text}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
