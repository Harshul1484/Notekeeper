import * as Select from "@radix-ui/react-select";
import { RiArrowDownSLine, RiCheckLine, RiSparklingFill } from "@remixicon/react";
import { Placeholder } from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { noteOf, saveNote } from "../../db/notes";
import { db } from "../../db/schema";
import { getFile } from "../../db/repo";
import { aiAvailable, streamChat } from "../../lib/ai";
import { firstPagesText, loadPdf } from "../../lib/pdf";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";
import { buildSummaryPrompt, mdToHtml, TEMPLATES, type Template } from "./helpers";

const PLACEHOLDER = "You don't have any notes for this item, you can add some by typing here or have AI generate a summary for you based on popular templates.";

/** Notes tab: the item's free-form notes plus "Create summary with AI". */
export function NotesTab({ itemId }: { itemId: string }) {
  const note = useLiveQuery(() => noteOf(itemId), [itemId]);
  if (note === undefined) return null;
  return <NotesEditor key={itemId} itemId={itemId} initial={note?.content ?? ""} />;
}

function NotesEditor({ itemId, initial }: { itemId: string; initial: string }) {
  const [template, setTemplate] = useState<Template>("Summary");
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dirty = useRef<string | null>(null);
  const flush = () => {
    clearTimeout(timer.current);
    if (dirty.current !== null) void saveNote(itemId, dirty.current);
    dirty.current = null;
  };
  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: PLACEHOLDER })],
    content: initial,
    editorProps: { attributes: { class: "notes-editor selectable min-h-12 w-[97%] text-[1em] leading-[1.5] text-ink outline-none" } },
    onUpdate: ({ editor }) => {
      dirty.current = editor.isEmpty ? "" : editor.getHTML();
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 500);
    },
  });
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps -- save pending edits on unmount

  const generate = async () => {
    if (!editor || busy) return;
    if (!aiAvailable()) return toast({ type: "failed", title: "AI unavailable", text: "Please try again later" });
    setBusy(true);
    try {
      const item = (await db.items.get(itemId))!;
      const base = editor.isEmpty ? "" : editor.getHTML();
      const full = await streamChat(buildSummaryPrompt(template, item, await pdfOpening(itemId)), (_d, soFar) => editor.commands.setContent(base + mdToHtml(soFar), { emitUpdate: false }));
      editor.commands.setContent(base + mdToHtml(full), { emitUpdate: false });
      await saveNote(itemId, editor.getHTML());
    } catch (err) {
      toast({ type: "failed", title: "AI request failed", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col pb-[50px]">
      <EditorContent editor={editor} onClick={() => editor?.commands.focus()} className={cn("min-h-12 flex-1", busy && "t12 pointer-events-none cursor-wait opacity-90")} />
      <div className="mt-[46px] flex flex-col gap-2.5 border-t border-dashed border-line pt-3">
        <div className="flex items-center justify-between gap-[30px]">
          <div className="text-[.9em] font-[450] text-ink-2">Create summary with AI</div>
          <div className="flex">
            <Select.Root value={template} onValueChange={(v) => setTemplate(v as Template)}>
              <Select.Trigger aria-label="Notes template type" className="t12 mr-2.5 inline-flex h-8 items-center justify-center gap-[5px] rounded-pill bg-bg-2 px-[15px] text-[.9em] leading-none font-medium text-ink-2 hover:text-ink">
                <Select.Value />
                <Select.Icon className="ml-0.5 flex items-center">
                  <RiArrowDownSLine className="h-[11px] w-[11px]" />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content position="popper" sideOffset={4} className="anim-fade z-50 overflow-hidden rounded-xl border-2 border-line bg-bg">
                  <Select.Viewport className="p-[5px]">
                    {TEMPLATES.map((t) => (
                      <Select.Item key={t} value={t} className="relative flex h-7 cursor-pointer items-center rounded pr-[35px] pl-[25px] text-[.95em] leading-none font-[450] text-ink-2 outline-none select-none data-[highlighted]:bg-bg-2 data-[highlighted]:text-ink">
                        <Select.ItemText>{t}</Select.ItemText>
                        <Select.ItemIndicator className="absolute left-0 inline-flex w-[25px] items-center justify-center">
                          <RiCheckLine className="h-3 w-3" />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
            <button type="button" onClick={generate} disabled={busy} className="t12 flex h-8 items-center gap-2 rounded-pill bg-primary pr-[15px] pl-3 text-[.9em] font-[550] text-white hover:bg-primary-hover disabled:opacity-70">
              <RiSparklingFill className={cn("h-3.5 w-3.5", busy && "animate-pulse")} /> Generate
            </button>
          </div>
        </div>
        <div className="text-[.8em] leading-[1.35] text-ink-2 opacity-80">*Generative AI can be wrong. Use generated notes as a starting point and review them as you go along.</div>
      </div>
    </div>
  );
}

/** Text of the first pages of the item's stored PDF, or "" when there is none. */
async function pdfOpening(itemId: string) {
  const att = (await db.attachments.where("item_id").equals(itemId).toArray()).find((a) => a.file_path);
  const file = att && (await getFile(att.file_path));
  if (!file) return "";
  try {
    const doc = await loadPdf(file.blob);
    try {
      return await firstPagesText(doc, 3);
    } finally {
      void doc.loadingTask.destroy();
    }
  } catch {
    return "";
  }
}
