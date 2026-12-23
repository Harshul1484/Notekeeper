import * as ContextMenu from "@radix-ui/react-context-menu";
import { RiAddLine, RiArrowRightSLine, RiAsterisk, RiChat1Fill, RiDeleteBinLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { db, type Page } from "../db/schema";
import { addPage, deletePage, pagesOf, pageTitle, sourcesOf, updateNotebook, updatePage } from "../db/notebooks";
import { cn, htmlToText } from "../lib/util";
import { ThreadChat } from "../components/ai/ThreadChat";
import { WindowFrame } from "../components/layout/WindowFrame";
import { Field, InfoPopover, TextArea, TextField } from "../components/notebooks/InfoPopover";
import { RichEditor } from "../components/notebooks/RichEditor";
import { SourcesPanel } from "../components/notebooks/SourcesPanel";
import { menuContentClass, menuItemClass } from "../components/ui/menu";

const SIDEBAR = 550;

/** `/category/:categoryId/notebook/:notebookId` — pages on the left, sources / Talk to AI sidebar on the right. */
export function NotebookPage() {
  const { categoryId = "", notebookId = "" } = useParams();
  const navigate = useNavigate();
  const notebook = useLiveQuery(() => db.notebooks.get(notebookId), [notebookId]);
  const pages = useLiveQuery(() => pagesOf(notebookId), [notebookId]);
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];
  const [index, setIndex] = useState(0);
  const [sidebar, setSidebar] = useState(false);
  const [tab, setTab] = useState<"sources" | "threads">("sources");
  const current = Math.min(index, (pages?.length ?? 1) - 1);
  const page = pages?.[current];
  const sourceCount = useLiveQuery(() => (page ? db.page_items.where("page_id").equals(page.id).count() : 0), [page?.id]) ?? 0;

  useEffect(() => {
    if (notebook === null) navigate(`/category/${categoryId}`, { replace: true });
  }, [notebook, categoryId, navigate]);

  const context = useCallback(async () => {
    if (!page) return "";
    const fresh = await db.pages.get(page.id);
    const items = await Promise.all((await sourcesOf(page.id)).map((s) => db.items.get(s.item_id)));
    const sources = items.filter((i) => i != null).map((i) => `- ${i.title}${i.year ? ` (${i.year})` : ""}${i.abstract ? `: ${i.abstract}` : ""}`);
    return `You are a research assistant. The user is writing a notebook page titled "${pageTitle(fresh ?? page, current)}".\n\nPage text:\n${htmlToText(fresh?.content ?? "")}\n\nSources:\n${sources.join("\n") || "(none)"}`;
  }, [page, current]);

  if (!notebook || !pages) return null;

  const addNew = async () => {
    await addPage(notebook.id);
    setIndex(pages.length);
  };

  return (
    <div className="h-screen bg-bg">
      <WindowFrame crumb={notebook.title} right={null}>
        <div className="fixed top-0 z-[150] flex h-[59px] items-center justify-end gap-3 px-5" style={{ right: sidebar ? SIDEBAR : 0 }}>
          {!sidebar && (
            <button
              type="button"
              onClick={() => setSidebar(true)}
              className="t12 z-[100] flex items-center gap-[5px] rounded-pill border-2 border-line px-3 py-2 text-[.9em] leading-none font-medium hover:border-primary hover:bg-bg"
            >
              Sources ({sourceCount})
            </button>
          )}
          <InfoPopover tooltip="Notebook info" title={notebook.title || "Untitled Notebook"} created_at={notebook.created_at} updated_at={notebook.updated_at}>
            <Field label="Title">
              <TextField defaultValue={notebook.title} placeholder="Notebook Title" onChange={(e) => void updateNotebook(notebook.id, { title: e.target.value })} />
            </Field>
            <Field label="Category">
              <select
                value={notebook.category_id}
                onChange={async (e) => {
                  await updateNotebook(notebook.id, { category_id: e.target.value });
                  navigate(`/category/${e.target.value}/notebook/${notebook.id}`, { replace: true });
                }}
                className="h-9 rounded-[9px] border border-line bg-transparent px-3 text-[.85em] outline-none focus:border-primary"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Description">
              <TextArea defaultValue={notebook.description ?? ""} placeholder="Describe your notebook..." onChange={(e) => void updateNotebook(notebook.id, { description: e.target.value || null })} />
            </Field>
          </InfoPopover>
        </div>

        <div className="flex h-full w-full">
          <div className="flex h-full min-w-0 flex-[1_1_600px] gap-5 pr-[5px] pb-[5px]">
            <nav className="group z-50 flex max-h-[calc(100vh-150px)] flex-col justify-center gap-[7px] px-5 opacity-50 transition-opacity duration-200 hover:opacity-100">
              {pages.map((p, i) => (
                <ContextMenu.Root key={p.id}>
                  <ContextMenu.Trigger asChild>
                    <div className="flex items-center gap-2.5 text-[.9em]">
                      <button
                        type="button"
                        onClick={() => setIndex(i)}
                        className={cn(
                          "t12 flex h-7 w-7 items-center justify-center rounded-pill text-[.9em] leading-none font-[450] hover:bg-bg-3",
                          i === current ? "bg-primary text-bg hover:bg-primary" : "bg-black/10 text-ink-2",
                        )}
                      >
                        {i + 1}
                      </button>
                      <div className="pointer-events-none absolute left-[57px] h-[30px] max-w-[150px] overflow-hidden rounded-[7px] bg-bg px-1 text-[.95em] leading-[30px] text-ellipsis whitespace-nowrap text-ink-2 opacity-0 group-hover:opacity-100">
                        {pageTitle(p, i)}
                      </div>
                    </div>
                  </ContextMenu.Trigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Content className={menuContentClass}>
                      <ContextMenu.Item
                        className={menuItemClass}
                        onSelect={async () => {
                          await deletePage(p.id);
                          if (i <= current) setIndex(Math.max(0, current - 1));
                        }}
                      >
                        <RiDeleteBinLine className="h-4 w-4" /> Delete permanently
                      </ContextMenu.Item>
                    </ContextMenu.Content>
                  </ContextMenu.Portal>
                </ContextMenu.Root>
              ))}
              <button type="button" aria-label="Add page" onClick={addNew} className="t12 flex h-7 w-7 flex-[0_0_28px] items-center justify-center rounded-pill bg-bg-2 text-[.95em] leading-none hover:bg-bg-3">
                <RiAddLine className="-mt-px h-3 w-3" />
              </button>
            </nav>
            <div className="relative h-full flex-1 overflow-y-auto">{page && <PageEditor key={page.id} page={page} index={current} />}</div>
          </div>

          {sidebar && (
            <aside className="anim-slide-left z-[100] -mt-[59px] flex h-[calc(100%+59px)] w-[550px] flex-[0_0_550px] flex-col border-l border-dashed border-line">
              <div className="sticky z-[200] mx-3 mt-[11px] mb-[15px] flex items-center justify-center">
                <div className="-mx-[7px] flex h-[38px] w-[calc(100%-12px)] overflow-hidden rounded-pill border border-line text-ink-2">
                  <SidebarTab active={tab === "sources"} onClick={() => setTab("sources")} className="rounded-l-pill">
                    <RiAsterisk className="h-4 w-4" /> Sources ({sourceCount})
                  </SidebarTab>
                  <SidebarTab active={tab === "threads"} onClick={() => setTab("threads")}>
                    <RiChat1Fill className="h-[22px] w-[22px]" /> Talk to AI
                  </SidebarTab>
                  <SidebarTab onClick={() => setSidebar(false)} className="flex-[0_0_82px] rounded-r-pill border-r-0" aria-label="Close sidebar">
                    <RiArrowRightSLine className="h-4 w-4" />
                  </SidebarTab>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {page &&
                  (tab === "sources" ? (
                    <SourcesPanel key={page.id} pageId={page.id} />
                  ) : (
                    <div className="h-full px-3 pb-3">
                      <ThreadChat scope={{ page_id: page.id }} intro="You can ask anything related to this page or its sources, and our AI will provide you with the best possible answers." context={context} />
                    </div>
                  ))}
              </div>
            </aside>
          )}
        </div>
      </WindowFrame>
    </div>
  );
}

function SidebarTab({ active, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "flex w-full items-center justify-center gap-[9px] border-r border-line px-4 text-[.9em] leading-none font-medium whitespace-nowrap transition-colors duration-200 hover:text-ink",
        active && "text-primary hover:text-primary",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Title textarea + editor for one page; autosaves to `pages`. */
function PageEditor({ page, index }: { page: Page; index: number }) {
  const navigate = useNavigate();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef(0);
  const save = useCallback((content: string) => void updatePage(page.id, { content }), [page.id]);

  const fit = (el: HTMLTextAreaElement) => {
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(() => {
    if (titleRef.current) fit(titleRef.current);
  }, []);

  return (
    <div className="mx-auto flex max-w-[700px] flex-col pb-[100px]">
      <div className="my-[25px] mb-5 flex items-center gap-3">
        <textarea
          ref={titleRef}
          rows={1}
          defaultValue={page.title}
          placeholder={`Untitled Page ${index + 1}`}
          onInput={(e) => {
            fit(e.currentTarget);
            const title = e.currentTarget.value;
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => void updatePage(page.id, { title }), 300);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          className="w-[90%] resize-none overflow-hidden bg-bg p-0.5 font-serif text-[1.9em] leading-[1.3] font-medium text-ink outline-none"
        />
      </div>
      <div className="relative flex min-h-[600px]">
        <RichEditor
          content={page.content}
          onChange={save}
          placeholder="Start writing"
          floating
          className="w-[97%] font-[system-ui,sans-serif] text-[1em] leading-[1.5]"
          onOpenItem={async (id) => {
            const item = await db.items.get(id);
            if (item) navigate(`/category/${item.category_id}/item/${item.id}`);
          }}
        />
      </div>
    </div>
  );
}
