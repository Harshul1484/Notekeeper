import * as Popover from "@radix-ui/react-popover";
import { RiAddCircleFill, RiFileCopy2Fill, RiFileTextFill, RiIndeterminateCircleFill, RiVoiceprintFill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { itemAuthors, moveItem, setItemAuthors, type AuthorName } from "../../db/items";
import { addToListenQueue } from "../../db/playlist";
import { updateItem } from "../../db/repo";
import { db, type Item } from "../../db/schema";
import { PAGE_COLOR_NAMES, PAGE_COLORS } from "../../lib/pageColor";
import { cn } from "../../lib/util";
import { copyBibtex } from "./ItemMenu";

const FIELDS: [keyof Item, string][] = [
  ["link", "Link"], ["doi", "DOI"], ["isbn", "ISBN"], ["publisher", "Publisher"], ["catalogue", "Catalogue"], ["issue", "Issue"], ["pages", "Pages"], ["series", "Series"],
];

const input = "t12 h-[30px] flex-[1_1_auto] rounded-[9px] bg-bg-2 px-2.5 text-[.85em] outline-none focus:bg-bg focus:shadow-[0_0_0_2px_var(--primary-color)] placeholder:text-ink-2 placeholder:opacity-70";
const field = "flex gap-4 pr-[18px] pl-3 focus-within:[&>label]:font-semibold focus-within:[&>label]:text-ink";
const label = "mb-px flex-[0_0_90px] text-[.8em] font-[450] select-none";
const bigButton = "t12 flex h-[34px] flex-[1_1_auto] cursor-pointer items-center justify-center gap-2 rounded-[9px] bg-bg-2 px-4 text-[.85em] font-medium text-ink hover:bg-primary hover:text-white [&>svg]:text-ink-2 hover:[&>svg]:text-white active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-70";

const added = (iso: string) => {
  const d = new Date(iso);
  return `Added ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} at ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }).toLowerCase()}`;
};

/** Item info panel (reader nav ⓘ): editable metadata, authors, page color, BibTeX and audio summary. `children` is the trigger. */
export function ItemInfoPopover({ itemId, children }: { itemId: string; children: ReactNode }) {
  const item = useLiveQuery(() => db.items.get(itemId), [itemId]);
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];
  const navigate = useNavigate();
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={16} onOpenAutoFocus={(e) => e.preventDefault()} className="anim-rise z-[105] w-[450px] rounded-xl border-2 border-line bg-bg px-1 pt-1 shadow-[rgba(14,18,22,.15)_0_0_38px_-10px,rgba(14,18,22,.2)_0_10px_20px_-15px,rgba(14,18,22,.1)_0_10px_38px_10px] outline-none">
          {item && (
            <>
              <div className="flex items-center justify-between border-b border-bg-2 px-3 pt-[7px] pb-[15px]">
                <div className="flex gap-[14px] text-[.9em] leading-[1.3] font-medium">
                  <div className="flex h-[42px] flex-[0_0_42px] items-center justify-center rounded-xl bg-bg-2"><RiFileTextFill className="h-5 w-5 text-ink-2" /></div>
                  <div className="mt-[3px]">
                    <div className="block h-[1.2em] w-[355px] truncate">{item.title}</div>
                    <div className="mt-1 text-[.95em] font-normal text-ink-2">{added(item.created_at)}</div>
                  </div>
                </div>
              </div>
              <div key={item.id} className="flex max-h-[600px] flex-col gap-2.5 overflow-x-hidden overflow-y-scroll pt-3 pb-[18px]">
                <fieldset className={field}>
                  <label className={label}>Category</label>
                  <select
                    value={item.category_id}
                    onChange={async (e) => {
                      await moveItem(item.id, e.target.value);
                      navigate(`/category/${e.target.value}/item/${item.id}`);
                    }}
                    className="h-8 appearance-none rounded-pill bg-bg-2 px-4 text-[.85em] leading-none text-ink outline-none hover:shadow-[0_0_0_2px_var(--primary-color)] focus:shadow-[0_0_0_2px_var(--primary-color-hover)]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </fieldset>
                <Field name="title" label="Title" item={item} placeholder="Research item title" />
                <Field name="year" label="Year" item={item} placeholder="2000" />
                <fieldset className={field}>
                  <label className={label}>Authors</label>
                  <Authors itemId={item.id} />
                </fieldset>
                <fieldset className={field}>
                  <label className={label}>Abstract</label>
                  <textarea
                    ref={(el) => {
                      if (el) el.style.height = `${el.scrollHeight}px`; // grows to the text like the desktop
                    }}
                    defaultValue={item.abstract ?? ""}
                    placeholder="Exploring the impact of artificial intelligence on society."
                    onBlur={(e) => void updateItem(item.id, { abstract: e.target.value || null })}
                    className={cn(input, "min-h-[180px] p-3 font-mono leading-[1.4]")}
                  />
                </fieldset>
                {FIELDS.map(([name, l]) => <Field key={name} name={name} label={l} item={item} />)}
                <div className="my-[5px] h-px w-full bg-bg-2" />
                <Field name="progress" label="Progress" item={item} slot="%" />
                <Field name="time_spent" label="Time spent" item={item} slot="seconds" />
                <fieldset className={field}>
                  <label className={label}>Page color</label>
                  <div className="mt-[3px] mb-[5px] flex gap-[3px]">
                    {PAGE_COLOR_NAMES.map((key) => (
                      <div
                        key={key}
                        onClick={() => void updateItem(item.id, { color: key })}
                        className={cn("t12 h-[27px] w-[27px] cursor-pointer rounded-pill border-2 hover:scale-105 active:scale-100 active:brightness-90", (item.color ?? "grey") === key && "shadow-[inset_0_0_0_4px_currentcolor]")}
                        style={{ backgroundColor: PAGE_COLORS[key].primary, borderColor: PAGE_COLORS[key].secondary, color: PAGE_COLORS[key].secondary }}
                      />
                    ))}
                  </div>
                </fieldset>
                <div className="my-[5px] h-px w-full bg-bg-2" />
                <fieldset className={field}>
                  <label className={label}>Citation</label>
                  <button type="button" onClick={() => void copyBibtex(item)} className={bigButton}>
                    <RiFileCopy2Fill className="h-3.5 w-3.5" />Copy BibTeX
                  </button>
                </fieldset>
                <div className="my-[5px] h-px w-full bg-bg-2" />
                <fieldset className={field}>
                  <label className={label}>Audio</label>
                  <div className="w-full">
                    <button type="button" onClick={() => (item.audio_summary ? navigate("/listen") : void addToListenQueue(item.id))} className={cn(bigButton, "w-full")}>
                      <RiVoiceprintFill className="h-4 w-4" />{item.audio_summary ? "Play summary" : "Generate audio summary"}
                    </button>
                    <div className="py-2.5 text-[.75em] leading-[1.5em] text-ink-2">Audio summaries are generated and narrated by AI. Check important information.</div>
                  </div>
                </fieldset>
              </div>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Field({ name, label: l, item, placeholder, slot }: { name: keyof Item; label: string; item: Item; placeholder?: string; slot?: string }) {
  const numeric = name === "year" || name === "progress" || name === "time_spent";
  return (
    <fieldset className={field}>
      <label className={label}>{l}</label>
      <input
        type="text"
        defaultValue={item[name] == null ? "" : String(item[name])}
        placeholder={placeholder}
        onBlur={(e) => {
          const v = e.target.value.trim();
          void updateItem(item.id, { [name]: numeric ? (v === "" ? (name === "year" ? null : 0) : Number(v)) : v || null });
        }}
        className={input}
      />
      {slot && <div className="flex flex-[1_0_100px] items-center text-[.85em] text-ink-2">{slot}</div>}
    </fieldset>
  );
}

function Authors({ itemId }: { itemId: string }) {
  const authors = useLiveQuery(() => itemAuthors(itemId), [itemId]);
  const [draft, setDraft] = useState<AuthorName>({ first_name: "", last_name: "" });
  if (!authors) return null;
  const names: AuthorName[] = authors.map((a) => ({ first_name: a.first_name, last_name: a.last_name }));
  const save = (next: AuthorName[]) => void setItemAuthors(itemId, next);
  const row = (a: AuthorName, onChange: (p: Partial<AuthorName>) => void, control: ReactNode) => (
    <div className="mb-[7px] flex items-center gap-2.5">
      <div className="flex gap-[5px]">
        <input type="text" placeholder="first" defaultValue={a.first_name} onBlur={(e) => onChange({ first_name: e.target.value })} className={cn(input, "w-[110px] flex-none")} />
        <input type="text" placeholder="last" defaultValue={a.last_name} onBlur={(e) => onChange({ last_name: e.target.value })} className={cn(input, "w-[110px] flex-none")} />
      </div>
      <div className="flex items-center">{control}</div>
    </div>
  );
  const add = () => {
    if (!draft.first_name.trim() && !draft.last_name.trim()) return;
    save([...names, draft]);
    setDraft({ first_name: "", last_name: "" });
  };
  return (
    <div key={authors.map((a) => a.id).join()}>
      {names.map((a, i) => (
        <div key={authors[i].id}>
          {row(a, (p) => save(names.map((n, j) => (j === i ? { ...n, ...p } : n))), (
            <button type="button" aria-label="Remove author" onClick={() => save(names.filter((_, j) => j !== i))} className="t12 flex items-center text-ink-2 hover:text-ink">
              <RiIndeterminateCircleFill className="h-4 w-4" />
            </button>
          ))}
        </div>
      ))}
      {row(draft, (p) => setDraft((d) => ({ ...d, ...p })), (
        <button type="button" aria-label="Add author" onClick={add} className="t12 flex items-center text-ink-2 hover:text-ink">
          <RiAddCircleFill className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}
