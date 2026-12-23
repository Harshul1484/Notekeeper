import { RiBookOpenLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState, type ReactNode } from "react";
import { addComment, annotationsOf, deleteAnnotation, deleteComment } from "../../db/annotations";
import { db, type Annotation, type Comment } from "../../db/schema";
import { aiAvailable, streamChat } from "../../lib/ai";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";
import { renderMarkdown } from "../ai/ThreadChat";
import { AutoTextarea } from "../ui/AutoTextarea";
import { formatStamp } from "./helpers";

/** Annotations tab: the item's highlights as a numbered timeline, each with its comment thread. */
export function AnnotationsTab({ itemId, onFocus }: { itemId: string; onFocus: (id: string) => void }) {
  const data = useLiveQuery(async () => {
    const anns = await annotationsOf(itemId);
    const comments = await db.comments.where("annotation_id").anyOf(anns.map((a) => a.id)).sortBy("created_at");
    const item = await db.items.get(itemId);
    return { anns, comments, title: item?.title ?? "" };
  }, [itemId]);
  if (!data) return null;
  if (!data.anns.length) return <Tutorial />;
  return (
    <ul className="flex w-full flex-col pb-[30px]">
      {data.anns.map((a, i) => (
        <AnnotationRow key={a.id} n={i + 1} a={a} title={data.title} comments={data.comments.filter((c) => c.annotation_id === a.id)} onFocus={() => onFocus(a.id)} />
      ))}
    </ul>
  );
}

const AI_UNAVAILABLE = { type: "failed" as const, title: "AI unavailable", text: "Please try again later" };
const ZIGZAG =
  "[mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_bottom/13px_51%_repeat-x,conic-gradient(from_135deg_at_top,#0000,#000_1deg_89deg,#0000_90deg)_top/13px_51%_repeat-x]";

function AnnotationRow({ n, a, title, comments, onFocus }: { n: number; a: Annotation; title: string; comments: Comment[]; onFocus: () => void }) {
  const [text, setText] = useState("");
  const [prompt, setPrompt] = useState("");
  const [live, setLive] = useState<string | null>(null);

  const save = async () => {
    const t = text.trim() || prompt;
    if (!t) return;
    setText("");
    setPrompt("");
    await addComment(a.id, t);
  };
  const ask = async () => {
    const q = text.trim() || prompt;
    if (!q || live !== null) return;
    setText("");
    setPrompt(q);
    if (!aiAvailable()) return toast(AI_UNAVAILABLE);
    setLive("");
    try {
      const quote = a.type === "highlight" ? `"${a.content.text ?? ""}"` : "an area of the page captured as an image";
      const system = `You are a research assistant. The user is reading "${title}" and highlighted this on page ${a.position.page}: ${quote}\nAnswer about that passage, concisely, in Markdown.`;
      const reply = await streamChat([{ role: "system", content: system }, { role: "user", content: q }], (_d, soFar) => setLive(soFar));
      await addComment(a.id, reply, { is_ai: true, prompt: q });
      setPrompt("");
    } catch (err) {
      toast({ type: "failed", title: "AI request failed", text: (err as Error).message });
    } finally {
      setLive(null);
    }
  };

  return (
    <li className="mt-[5px] mb-[30px] w-full">
      <div className="flex">
        <div className="mr-2.5 flex flex-[0_0_26px] flex-col items-center">
          <div className="my-1 flex h-[26px] w-[26px] items-center justify-center rounded-pill bg-bg-2 text-[12px] leading-[26px] font-semibold text-ink">{n}</div>
          <div className="w-[2px] flex-1 bg-bg-2" />
        </div>
        <div className="mt-[3px] min-w-0 flex-1 pb-2.5">
          <div role="button" tabIndex={0} onClick={onFocus} onKeyDown={(e) => e.key === "Enter" && onFocus()} className="cursor-pointer rounded-xl border border-dashed border-line px-1.5 py-1 leading-[1.5]">
            {a.type === "area" && a.content.image ? (
              <div>
                <img alt="Screenshot" src={a.content.image} className={cn("max-w-full border-t border-line", ZIGZAG)} />
              </div>
            ) : (
              <span className="selectable bg-highlight py-[2px] text-[.9em] font-[450] text-ink [box-decoration-break:clone]">{a.content.text}</span>
            )}
          </div>
        </div>
      </div>
      <Rail>
        <div className="flex w-full items-center justify-between text-[.85em] font-[450] text-ink-2">
          <div className="flex h-6 items-center gap-2">
            <div>Annotation</div>
            <div className="opacity-40">/</div>
            <div>Page {a.position.page}</div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void deleteAnnotation(a.id)} className="hover:text-ink">
              Delete
            </button>
          </div>
        </div>
      </Rail>
      <ul className="m-0 list-none p-0">
        {comments.map((c) => (
          <CommentRow key={c.id} prompt={c.prompt} stamp={formatStamp(c.created_at)} onDelete={() => void deleteComment(c.id)}>
            {renderMarkdown(c.content.text)}
          </CommentRow>
        ))}
        {live !== null && (
          <CommentRow prompt={prompt}>
            {live ? (
              renderMarkdown(live)
            ) : (
              <div className="flex flex-col gap-2 py-1">
                <div className="h-[13px] w-full animate-pulse bg-bg" />
                <div className="h-[13px] w-[70%] animate-pulse bg-bg [animation-delay:.2s]" />
              </div>
            )}
          </CommentRow>
        )}
        <Rail last>
          <div className="w-full rounded-[9px] bg-bg-2 p-[7px] text-[.85em] font-[450]">
            {prompt && live === null && <div className="anim-rise font-medium text-[purple]">{prompt}</div>}
            <AutoTextarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Your comment" aria-label="Your comment" className="mb-[.5em] px-[3px] leading-[1.45] text-ink placeholder:text-ink-2" />
            {(text.trim() || prompt) && live === null && (
              <div className="anim-rise mt-1.5 flex items-center justify-end gap-[5px]">
                <ComposerButton onClick={ask}>Ask AI</ComposerButton>
                <div className="leading-none">or</div>
                <ComposerButton onClick={save}>Save</ComposerButton>
              </div>
            )}
          </div>
        </Rail>
      </ul>
    </li>
  );
}

/** A timeline row: dot + line on the left, content on the right. `last` hides the trailing line. */
function Rail({ children, last, lead = 3 }: { children: ReactNode; last?: boolean; lead?: number }) {
  return (
    <li className="flex items-start">
      <div className="mr-2.5 flex flex-[0_0_26px] flex-col items-center">
        <div className="w-[2px] bg-bg-2" style={{ flex: `0 0 ${lead}px` }} />
        <div className="my-1 h-2.5 w-2.5 flex-[0_0_10px] rounded-pill bg-bg-2" />
        <div className={cn("w-[2px] flex-[1_0_15px] bg-bg-2", last && "opacity-0")} />
      </div>
      {children}
    </li>
  );
}

function CommentRow({ prompt, stamp, onDelete, children }: { prompt: string | null; stamp?: string; onDelete?: () => void; children: ReactNode }) {
  return (
    <Rail lead={8}>
      <div className="group w-full flex-1 pb-[5px] text-[.85em]">
        <div className="selectable w-full rounded-xl bg-bg-2 px-2.5 py-[7px] text-[1.1em] leading-[1.45] text-ink [&_p]:text-[.95em]">
          {prompt && <div className="mb-[3px] font-medium">{prompt}</div>}
          {children}
        </div>
        {stamp && (
          <div className="mt-[3px] flex h-[22px] items-center justify-between gap-2 px-1.5 text-ink-2">
            <div>{stamp}</div>
            <button type="button" onClick={onDelete} className="opacity-0 group-hover:opacity-100 hover:text-ink">
              Delete
            </button>
          </div>
        )}
      </div>
    </Rail>
  );
}

const ComposerButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="t12 flex h-7 min-w-[50px] items-center justify-center rounded-[9px] border border-line bg-bg px-3 text-[1em] font-[550] text-ink-2 hover:text-ink">
    {children}
  </button>
);

function Tutorial() {
  return (
    <div className="mt-[7px] w-[350px] rounded-xl bg-bg-2 p-1.5 text-[.9em] leading-[1.4] text-ink-2">
      <div className="mb-1.5 flex items-center gap-2 rounded-pill px-[5px] py-1 text-[.9em] font-medium">
        <RiBookOpenLine className="h-4 w-4" /> Tutorial <div className="h-px flex-1 bg-bg" />
      </div>
      <TutorialArt />
      <div className="mx-1 my-[3px] text-[.9em] font-[450]">Start by creating highlights on your document. They will appear here as annotations for you to take notes on and review with AI.</div>
    </div>
  );
}

/** Stand-in for the desktop's tutorial gif: a reader window with a highlight and the notes window beside it. */
function TutorialArt() {
  return (
    <svg viewBox="0 0 338 264" className="block w-full rounded-md" aria-hidden="true">
      <defs>
        <linearGradient id="tut-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8ec5e8" />
          <stop offset="1" stopColor="#d9ebf5" />
        </linearGradient>
      </defs>
      <rect width="338" height="264" fill="url(#tut-sky)" />
      <circle cx="286" cy="38" r="22" fill="#fff" opacity=".8" />
      <circle cx="306" cy="44" r="16" fill="#fff" opacity=".8" />
      <g>
        <rect x="14" y="22" width="286" height="242" rx="8" fill="#f6f1ec" />
        <rect x="14" y="22" width="286" height="20" rx="8" fill="#ece5de" />
        <circle cx="26" cy="32" r="3" fill="#e45a5a" />
        <circle cx="36" cy="32" r="3" fill="#e8b84a" />
        <circle cx="46" cy="32" r="3" fill="#58c05f" />
        <rect x="60" y="29" width="90" height="5" rx="2.5" fill="#b9b0a7" />
        <rect x="30" y="58" width="36" height="6" rx="3" fill="#555" />
        <rect x="30" y="72" width="118" height="12" rx="2" fill="#57c785" opacity=".8" />
        <rect x="30" y="88" width="90" height="12" rx="2" fill="#57c785" opacity=".8" />
        {[112, 124, 136, 148, 160, 172, 184, 196, 208, 220, 232].map((y) => (
          <rect key={y} x="30" y={y} width={y % 24 ? 118 : 96} height="4" rx="2" fill="#cfc6bc" />
        ))}
      </g>
      <g>
        <rect x="150" y="56" width="176" height="208" rx="8" fill="#ffe6ea" />
        <rect x="150" y="56" width="176" height="18" rx="8" fill="#f6d6db" />
        <circle cx="161" cy="65" r="2.5" fill="#e45a5a" />
        <circle cx="170" cy="65" r="2.5" fill="#e8b84a" />
        <circle cx="179" cy="65" r="2.5" fill="#58c05f" />
        <rect x="194" y="63" width="70" height="4" rx="2" fill="#c9a9b0" />
        <circle cx="312" cy="65" r="5" fill="none" stroke="#4a9b4a" strokeWidth="1.5" />
        <rect x="162" y="84" width="60" height="4" rx="2" fill="#b58f98" />
        <rect x="162" y="96" width="120" height="8" rx="2" fill="#3b2f33" />
        <rect x="162" y="110" width="104" height="8" rx="2" fill="#3b2f33" />
        <rect x="162" y="124" width="128" height="8" rx="2" fill="#3b2f33" />
        <rect x="162" y="138" width="80" height="8" rx="2" fill="#3b2f33" />
        <rect x="162" y="156" width="110" height="4" rx="2" fill="#8c7a7f" />
        <rect x="162" y="164" width="70" height="4" rx="2" fill="#8c7a7f" />
        <rect x="304" y="84" width="14" height="14" rx="7" fill="#fff" stroke="#c9a9b0" />
        <rect x="304" y="104" width="14" height="14" rx="7" fill="#fff" stroke="#4a9b4a" />
      </g>
    </svg>
  );
}
