import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState, type CSSProperties } from "react";
import { addComment } from "../../db/annotations";
import { db, type Annotation } from "../../db/schema";
import { aiAvailable, streamChat } from "../../lib/ai";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";

/** Quick AI prompts on a highlight (same labels and prompts as the desktop app). */
export const QUICK_ACTIONS = [
  { label: "Explain", title: "Explanation", prompt: "Explain this annotation in plain language and connect it to the paper's argument." },
  { label: "Why", title: "Why it matters?", prompt: "Explain why this annotation matters for the paper's argument, method, or evidence." },
  { label: "Define", title: "Definition", prompt: "Define the key term, concept, method, or claim in this annotation using the paper as context." },
] as const;

const aiUnavailable = () => toast({ id: "query-failed", type: "failed", title: "AI unavailable", text: "Please try again later" });

function Thread({ prompt, text }: { prompt: string | null; text: string }) {
  return (
    <div className="min-w-0 pb-[5px]">
      {prompt && <div className="px-[9px] pt-[7px] text-[11px] leading-[1.35] font-semibold text-ink">{prompt}</div>}
      <div className="px-[7px] pt-[5px] pb-1 text-[11px] leading-[1.35] whitespace-pre-wrap text-ink select-text">{text}</div>
    </div>
  );
}

/**
 * The white card attached to a highlight: its comment thread, a composer
 * ("Your comment" → Save) and the Explain | Why | Define AI quick actions.
 */
export function AnnotationCard({ annotation, focused, compact, style, onFocus }: { annotation: Annotation; focused: boolean; compact?: boolean; style?: CSSProperties; onFocus: () => void }) {
  const comments = useLiveQuery(() => db.comments.where("annotation_id").equals(annotation.id).sortBy("created_at"), [annotation.id]);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<{ title: string; text: string } | null>(null);
  const composer = useRef<HTMLDivElement>(null);

  const save = async () => {
    const text = draft.trim();
    if (!text) return;
    await addComment(annotation.id, text);
    setDraft("");
    if (composer.current) composer.current.textContent = "";
  };

  const ask = async (action: (typeof QUICK_ACTIONS)[number]) => {
    if (!aiAvailable()) return aiUnavailable();
    const item = await db.items.get(annotation.item_id);
    setPending({ title: action.title, text: "" });
    try {
      const reply = await streamChat(
        [
          { role: "system", content: `You are a research assistant helping the user read the paper "${item?.title ?? ""}".${item?.abstract ? ` Abstract: ${item.abstract}` : ""}` },
          { role: "user", content: `${action.prompt}\n\nAnnotation:\n"${annotation.content.text ?? "(an image region of the page)"}"` },
        ],
        (_delta, soFar) => setPending({ title: action.title, text: soFar }),
      );
      await addComment(annotation.id, reply, { is_ai: true, prompt: action.title });
    } catch {
      aiUnavailable();
    }
    setPending(null);
  };

  const quickVisible = !comments?.length;
  return (
    <article
      data-annotation-card={annotation.id}
      onClick={(e) => {
        e.stopPropagation();
        onFocus();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      className={cn("reader-card t12 group absolute box-border max-h-[260px] w-[224px] cursor-pointer overflow-auto border bg-white p-1.5", compact && "z-[9] shadow-[0_12px_32px_rgba(0,0,0,.2)]")}
      style={{ borderColor: annotation.color, ...style }}
      data-focused={focused || undefined}
    >
      <div className="flex flex-col">
        {comments?.map((c) => <Thread key={c.id} prompt={c.prompt} text={c.content.text} />)}
        {pending && <Thread prompt={pending.title} text={pending.text || "…"} />}
        <div className="min-w-0 pb-[5px]">
          <div className={cn("overflow-hidden border border-transparent", editing && "border-[color-mix(in_srgb,var(--primary-color)_62%,var(--border-color))]")}>
            <div
              ref={composer}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              data-placeholder="Your comment"
              onFocus={() => setEditing(true)}
              onBlur={() => setEditing(false)}
              onInput={(e) => setDraft(e.currentTarget.textContent ?? "")}
              className="reader-composer min-h-[34px] w-full cursor-text px-[7px] pt-[5px] pb-1 text-[11px] leading-[1.35] text-ink outline-none select-text"
            />
            <div className={cn("t12 flex justify-end gap-1 overflow-hidden px-1.5", editing || draft.trim() ? "h-[30px] pb-1.5 opacity-100" : "h-0 opacity-0")}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={save} disabled={!draft.trim()} className="h-6 border border-line px-2 text-[11px] font-[650] text-ink-2 hover:border-ink-2 hover:text-ink disabled:opacity-60">
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
      <div
        className={cn(
          "reader-card-actions t12 sticky bottom-0 flex gap-[3px] overflow-hidden border-t border-[color-mix(in_srgb,var(--border-color)_72%,transparent)] bg-white",
          quickVisible ? "h-[35px] pt-1.5 pb-1 opacity-100" : "h-0 opacity-0 group-hover:h-[35px] group-hover:pt-1.5 group-hover:pb-1 group-hover:opacity-100",
        )}
      >
        {QUICK_ACTIONS.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={!!pending}
            onClick={() => ask(a)}
            className="flex h-[25px] min-w-0 flex-1 items-center justify-center border border-line px-[5px] text-[10.5px] leading-none font-[650] whitespace-nowrap text-ink-2 hover:border-ink-2 hover:text-ink disabled:cursor-default disabled:opacity-60"
          >
            {a.label}
          </button>
        ))}
      </div>
    </article>
  );
}
