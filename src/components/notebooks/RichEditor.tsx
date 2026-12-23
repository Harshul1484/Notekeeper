import { RiBold, RiBracesLine, RiItalic, RiStrikethrough, RiSubscript2, RiSuperscript2, RiUnderline, type RemixiconComponentType } from "@remixicon/react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { db } from "../../db/schema";
import { cn } from "../../lib/util";
import { editorExtensions, mentionQuery } from "./editor";

interface Props {
  content: string;
  onChange: (html: string) => void;
  placeholder: string;
  className?: string;
  /** Show the desktop's floating format popup on selection (notebook pages). */
  floating?: boolean;
  onOpenItem?: (itemId: string) => void;
}

interface MentionState {
  query: string;
  from: number;
  to: number;
  x: number;
  y: number;
}

/** Tiptap editor with autosave, the selection format popup and the `@` item picker. */
export function RichEditor({ content, onChange, placeholder, className, floating, onOpenItem }: Props) {
  const timer = useRef<number>(0);
  const latest = useRef<string | null>(null);
  const [mention, setMention] = useState<MentionState | null>(null);
  const [active, setActive] = useState(0);
  const keys = useRef<{ mention: MentionState | null; active: number; count: number; pick: (i: number) => void }>({ mention: null, active: 0, count: 0, pick: () => {} });

  const editor = useEditor({
    extensions: editorExtensions(placeholder),
    content,
    editorProps: {
      attributes: { class: cn("notes-editor outline-none", className) },
      handleKeyDown: (_view, e) => {
        const k = keys.current;
        if (!k.mention || k.count === 0) return false;
        if (e.key === "ArrowDown") setActive((k.active + 1) % k.count);
        else if (e.key === "ArrowUp") setActive((k.active - 1 + k.count) % k.count);
        else if (e.key === "Enter" || e.key === "Tab") k.pick(k.active);
        else if (e.key === "Escape") setMention(null);
        else return false;
        return true;
      },
      handleClickOn: (_view, _pos, node) => {
        if (node.type.name === "mention" && node.attrs.id) onOpenItem?.(node.attrs.id);
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      latest.current = editor.getHTML();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (latest.current !== null) onChange(latest.current);
        latest.current = null;
      }, 400);
    },
    onTransaction: ({ editor }) => {
      const { selection } = editor.state;
      if (!selection.empty) return setMention(null);
      const { $from } = selection;
      const q = mentionQuery($from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc"));
      if (!q) return setMention(null);
      const from = $from.pos - q.length;
      const c = editor.view.coordsAtPos(from);
      setMention({ query: q.query, from, to: $from.pos, x: c.left, y: c.bottom });
    },
  });

  // Flush a pending autosave when the editor goes away (page switch, unmount).
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (latest.current !== null) onChange(latest.current);
    },
    [onChange],
  );

  const items = useLiveQuery(async () => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return (await db.items.filter((i) => !i.deleted_at && i.title.toLowerCase().includes(q)).limit(8).toArray()).sort((a, b) => a.title.localeCompare(b.title));
  }, [mention?.query]) ?? [];

  const pick = (i: number) => {
    const item = items[i];
    if (!item || !mention || !editor) return;
    editor
      .chain()
      .focus()
      .insertContentAt({ from: mention.from, to: mention.to }, [{ type: "mention", attrs: { id: item.id, label: item.title } }, { type: "text", text: " " }])
      .run();
    setMention(null);
  };
  keys.current = { mention, active: Math.min(active, Math.max(0, items.length - 1)), count: items.length, pick };
  useEffect(() => setActive(0), [mention?.query]);

  return (
    <>
      <EditorContent editor={editor} className="h-full w-full" />
      {floating && editor && <FormatPopup editor={editor} />}
      {mention && items.length > 0 && (
        <div className="anim-rise fixed z-[300] w-[230px] rounded-xl border border-line bg-card p-[3px]" style={{ left: mention.x, top: mention.y + 4, boxShadow: "var(--shadow-modal)" }}>
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
              onMouseEnter={() => setActive(i)}
              className={cn("flex w-full items-center gap-2 overflow-hidden rounded-[7px] px-2 py-[5px] text-left text-[14px] leading-5 text-ink", i === keys.current.active && "bg-bg")}
            >
              <span className="h-[22px] w-[22px] shrink-0 rounded-pill bg-bg-2" />
              <span className="truncate">{item.title}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

const FORMATS: { icon: RemixiconComponentType; label: string; title?: string; mark: string; block?: boolean }[] = [
  { icon: RiBold, label: "Format text as bold", mark: "bold" },
  { icon: RiItalic, label: "Format text as italics", mark: "italic" },
  { icon: RiUnderline, label: "Format text to underlined", mark: "underline" },
  { icon: RiStrikethrough, label: "Format text with a strikethrough", mark: "strike" },
  { icon: RiSubscript2, label: "Format Subscript", title: "Subscript", mark: "subscript" },
  { icon: RiSuperscript2, label: "Format Superscript", title: "Superscript", mark: "superscript" },
  { icon: RiBracesLine, label: "Insert code block", mark: "codeBlock", block: true },
];

/** The dark pill that floats under a text selection: B I U S x₂ x² {}. */
function FormatPopup({ editor }: { editor: Editor }) {
  const on = useEditorState({ editor, selector: ({ editor }) => FORMATS.map((f) => editor.isActive(f.mark)) });
  return (
    <BubbleMenu editor={editor} options={{ placement: "bottom-start", offset: 8 }} className="flex h-[34px] gap-[2px] rounded-pill border border-line bg-card p-[2px] shadow-[0_5px_10px_rgba(0,0,0,.3)]">
      {FORMATS.map((f, i) => (
        <button
          key={f.mark}
          type="button"
          aria-label={f.label}
          title={f.title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (f.block ? editor.chain().focus().toggleCodeBlock().run() : editor.chain().focus().toggleMark(f.mark).run())}
          className={cn(
            "flex w-6 items-center justify-center text-ink first:rounded-l-pill first:pl-[5px] last:rounded-r-pill last:pr-[5px] hover:bg-bg active:text-ink-2",
            on[i] && "bg-bg-2",
          )}
        >
          <f.icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </BubbleMenu>
  );
}
