import { RiAddLine, RiAlignLeft, RiArrowUpSLine, RiFocus3Line, RiInformationLine, RiKey2Line, RiSendPlaneFill, RiSparklingLine, RiTextWrap } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { db, type Message, type Thread } from "../../db/schema";
import { addMessage, createThread, deleteThread, threadsIn, updateMessage, type ThreadScope } from "../../db/threads";
import { aiAvailable, streamChat } from "../../lib/ai";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";

const SUGGESTIONS = [
  { label: "Key findings", Icon: RiKey2Line },
  { label: "Put into context", Icon: RiTextWrap },
  { label: "Summarize", Icon: RiAlignLeft },
  { label: "Main idea", Icon: RiFocus3Line },
  { label: "What is this about?", Icon: RiInformationLine },
];

interface Props {
  scope: ThreadScope;
  /** Empty-state sentence, e.g. "You can ask anything related to this item, …" */
  intro: string;
  /** Builds the system context sent with every request (abstract, page text, sources…). */
  context: () => Promise<string>;
  className?: string;
}

/** The Ask-AI thread panel shared by the item panel, notebook pages and categories. */
export function ThreadChat({ scope, intro, context, className }: Props) {
  const threads = useLiveQuery(() => threadsIn(scope).toArray().then((t) => t.sort((a, b) => b.created_at.localeCompare(a.created_at))), [JSON.stringify(scope)]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const current = threads?.find((t) => t.id === currentId) ?? threads?.[0];

  useEffect(() => {
    if (threads && threads.length === 0) void createThread(scope);
  }, [threads, scope]);

  if (!threads || !current) return <div className={cn("flex h-full w-full flex-col", className)} />;

  return (
    <div className={cn("-mt-2 flex h-full w-full flex-col", className)}>
      {showAll ? (
        <div className="mb-[26px] flex flex-col gap-3 overflow-y-auto">
          {threads.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setCurrentId(t.id);
                setShowAll(false);
              }}
              className="t12 flex items-center justify-between rounded-[14px] bg-bg-2 px-4 py-3 text-left text-[.9em] hover:bg-bg-3"
            >
              <span className="flex items-center gap-2 font-medium text-ink">
                Thread <span className="flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-black/10 text-[.9em]">{threads.length - i}</span>
              </span>
              <span className="text-ink-2">{relativeDay(t.created_at)}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="-mx-2.5 min-h-0 flex-1">
          <SingleThread key={current.id} thread={current} index={threads.length - threads.indexOf(current)} intro={intro} context={context} onRemove={() => void deleteThread(current.id)} />
        </div>
      )}
      <div className="mx-auto my-[9px] flex w-[calc(100%-20px)] items-center justify-center gap-[5px] rounded-pill bg-bg-2 text-center font-medium text-ink-2">
        {threads.length > 1 && (
          <>
            <button type="button" onClick={() => setShowAll((v) => !v)} className="t12 flex items-center justify-center gap-[7px] px-2.5 py-1 text-[.9em] hover:text-ink">
              <RiArrowUpSLine className={cn("h-[10px] w-[10px]", showAll && "rotate-180")} /> {showAll ? "Back" : `All threads (${threads.length})`}
            </button>
            <div className="h-[17px] w-px bg-line" />
          </>
        )}
        <button
          type="button"
          onClick={async () => {
            const t = await createThread(scope);
            setCurrentId(t.id);
            setShowAll(false);
          }}
          className="t12 flex items-center justify-center gap-[7px] px-2.5 py-1 text-[.9em] hover:text-ink"
        >
          <RiAddLine className="h-[10px] w-[10px]" /> Start new thread
        </button>
      </div>
    </div>
  );
}

function SingleThread({ thread, index, intro, context, onRemove }: { thread: Thread; index: number; intro: string; context: () => Promise<string>; onRemove: () => void }) {
  const messages = useLiveQuery(() => db.messages.where("thread_id").equals(thread.id).sortBy("created_at"), [thread.id]) ?? [];
  const [draft, setDraft] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, live]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || pendingId) return;
    setDraft("");
    if (taRef.current) taRef.current.style.height = "31px";
    await addMessage(thread.id, content, false);
    if (!aiAvailable()) {
      toast({ type: "failed", title: "AI unavailable", text: "Please try again later" });
      return;
    }
    const reply = await addMessage(thread.id, "", true);
    setPendingId(reply.id);
    setLive("");
    try {
      const history = [...messages, { content, is_ai: false }].map((m) => ({ role: m.is_ai ? ("assistant" as const) : ("user" as const), content: m.content }));
      const system = await context();
      const full = await streamChat([{ role: "system", content: system }, ...history], (_d, soFar) => setLive(soFar));
      await updateMessage(reply.id, full);
    } catch (err) {
      await updateMessage(reply.id, `Sorry, something went wrong: ${(err as Error).message}`);
    } finally {
      setPendingId(null);
      setLive("");
    }
  };

  return (
    <div className="flex h-full flex-col justify-between overflow-hidden rounded-[17px] bg-bg-2 px-1 pb-1">
      <div className="z-[1] flex items-center justify-between px-3 pt-2 pb-[5px] text-[.9em] text-ink-2">
        <div className="flex cursor-default items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-medium">
            Thread <div className="-mt-px flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-black/10 text-[.9em] leading-none">{index}</div>
          </div>
          <div className="h-1 w-1 rounded-pill bg-line" />
          <div className="capitalize">{relativeDay(thread.created_at)}</div>
          <div className="h-1 w-1 rounded-pill bg-line" />
          <div className="capitalize">{messages.length} messages</div>
        </div>
        <button type="button" onClick={onRemove} className="flex h-[27px] items-center rounded-[7px] font-medium text-ink-2 hover:text-ink">
          Remove
        </button>
      </div>
      <div ref={listRef} className="flex flex-[1_1_100%] flex-col gap-5 overflow-y-auto px-4 pt-3 pb-10">
        {messages.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center text-center text-[.9em] text-ink-2 opacity-70">
            <div className="max-w-[400px]">
              {intro}
              <div className="my-5 flex flex-wrap justify-center gap-1.5">
                {SUGGESTIONS.map(({ label, Icon }) => (
                  <button key={label} type="button" onClick={() => send(label)} className="flex items-center gap-1.5 rounded-pill bg-bg py-1.5 pr-2 pl-2.5 leading-none font-[450] whitespace-nowrap transition-[.12s] hover:text-ink">
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((m) => <MessageView key={m.id} message={m} live={m.id === pendingId ? live : null} loading={m.id === pendingId && !live} />)
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
        className="flex items-start rounded-[14px] border border-line bg-bg p-1 shadow-[0_-5px_10px_var(--background-color-secondary)]"
      >
        <textarea
          ref={taRef}
          value={draft}
          placeholder="Type a message"
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "31px";
            e.target.style.height = `${Math.min(160, e.target.scrollHeight)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(draft);
            }
          }}
          style={{ height: 31 }}
          className="w-full resize-none overflow-hidden bg-transparent py-[7px] pb-1.5 pl-2.5 text-[.95em] outline-none placeholder:font-mono"
        />
        <div className="flex items-center">
          <button type="submit" aria-label="Send" className="t12 flex h-[34px] w-[44px] items-center justify-center rounded-[10px] bg-primary text-[.9em] text-white hover:bg-primary-hover">
            <RiSendPlaneFill className="-mr-[3px] h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

function MessageView({ message, live, loading }: { message: Message; live: string | null; loading: boolean }) {
  if (!message.is_ai) {
    return (
      <div className="relative inline-flex max-w-[90%] gap-2.5 self-end rounded-[22px] bg-bg px-5 py-2 text-[.9em]">
        <p className="selectable m-0 whitespace-pre-wrap">{message.content}</p>
      </div>
    );
  }
  return (
    <div className="relative inline-flex max-w-[90%] gap-2.5 text-[.9em]">
      <div className="flex h-[30px] w-[30px] flex-[0_0_30px] items-center justify-center rounded-pill bg-bg text-purple">
        <RiSparklingLine className="h-4 w-4" />
      </div>
      {loading ? (
        <div className="absolute top-[9px] left-10 flex w-full flex-col gap-2">
          <div className="h-[13px] w-full animate-pulse bg-bg" />
          <div className="h-[13px] w-[70%] animate-pulse bg-bg [animation-delay:.2s]" />
        </div>
      ) : (
        <div className="selectable mt-1 min-w-0">{renderMarkdown(live ?? message.content)}</div>
      )}
    </div>
  );
}

/** Tiny markdown: paragraphs, bullet lists, **bold**, *italic*, `code`. Enough for chat replies. */
export function renderMarkdown(text: string): ReactNode {
  const blocks = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim().split(/\n{2,}/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return (
        <ul key={i} className="my-2 list-disc pl-5 first:mt-0 last:mb-0">
          {lines.map((l, j) => (
            <li key={j}>{inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>
          ))}
        </ul>
      );
    }
    if (/^#{1,3}\s/.test(block)) return <p key={i} className="my-2 font-semibold first:mt-0 last:mb-0">{inline(block.replace(/^#{1,3}\s/, ""))}</p>;
    return (
      <p key={i} className="my-2 leading-[1.5] whitespace-pre-wrap first:mt-0 last:mb-0">
        {inline(block)}
      </p>
    );
  });
}

function inline(s: string): ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`")) return <code key={i} className="rounded bg-black/10 px-1 font-mono text-[.9em]">{p.slice(1, -1)}</code>;
    if (p.startsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
    return p;
  });
}

export function relativeDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}
