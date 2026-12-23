import { RiCloseLine, RiFolderOpenLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { db } from "../../db/schema";
import { addFiles, addLink } from "../../lib/ingest";
import { cn } from "../../lib/util";
import { useUI } from "../../store/ui";
import { Modal } from "../ui/Modal";

const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** "Adds item to <Category>": a link field plus a .pdf drop zone. From Recent the category is a select. */
export function AddItemDialog({ categoryId }: { categoryId: string }) {
  const set = useUI((s) => s.set);
  const navigate = useNavigate();
  const onRecent = useLocation().pathname === "/";
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const [category, setCategory] = useState(categoryId);
  const [url, setUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const close = () => set({ addItemFor: null });
  const toCategory = () => navigate(`/category/${category}`);

  const submitLink = () => {
    if (!url.trim()) return;
    close();
    void addLink(url, category).then(toCategory);
  };
  const submitFiles = (files: FileList | File[]) => {
    const pdfs = [...files].filter(isPdf);
    if (!pdfs.length) return;
    close();
    void addFiles(pdfs, category).then(toCategory);
  };
  const name = categories?.find((c) => c.id === category)?.name ?? "";

  return (
    <Modal label="Add item" onClose={close} className="max-w-[550px] rounded-[17px] bg-bg p-[17px]">
      <h2 className="m-0 flex items-center gap-2 font-serif text-[1.3em] font-[550] text-ink">
        Adds item to{" "}
        {onRecent && categories ? (
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 appearance-none rounded-pill bg-bg-2 px-4 font-sans text-[.65em] font-normal text-ink outline-none hover:shadow-[0_0_0_2px_var(--primary-color)]">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        ) : (
          name
        )}
      </h2>
      <p className="mt-[5px] mb-[15px] max-w-[95%] text-[14px] leading-[1.5] text-ink-2">
        At the moment you can add research as .PDFs or webpages. Links from popular research sharing sites are automatically downloaded as PDFs.
      </p>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitLink()}
            placeholder="https://arxiv.org/abs/1304.0445"
            className="flex h-9 flex-[1_0_auto] rounded-pill bg-bg-2 px-[18px] text-[.9rem] leading-none"
          />
          <button type="button" onClick={submitLink} className="t12 flex h-9 items-center gap-2 rounded-pill bg-primary px-6 text-[.9rem] leading-none font-normal whitespace-nowrap text-white hover:bg-primary-hover">
            Add link
          </button>
        </div>
        <div className="flex items-center gap-2.5 px-2.5 text-[.85em]">
          <div className="h-px w-full flex-[0_1_auto] bg-line" />
          <div className="flex-[1_0_auto] text-ink-2">or import a .pdf file from your computer</div>
          <div className="h-px w-full flex-[0_1_auto] bg-line" />
        </div>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            submitFiles(e.dataTransfer.files);
          }}
          className={cn("t12 flex min-h-[290px] flex-col justify-center gap-2.5 rounded-xl bg-bg-2 p-2.5", dragging && "bg-bg-3")}
        >
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="text-[.85em] text-ink-2">Drag &amp; drop .pdf files to add</div>
            <button type="button" onClick={() => fileInput.current?.click()} className="t12 flex h-[23px] items-center gap-2 rounded-pill bg-primary py-[5px] pr-4 pl-[14px] text-[.9em] leading-none font-normal whitespace-nowrap text-white hover:bg-primary-hover">
              <RiFolderOpenLine className="h-[18px] w-[18px]" />
              Click to select
            </button>
            <input ref={fileInput} type="file" accept=".pdf,application/pdf" multiple hidden onChange={(e) => e.target.files && submitFiles(e.target.files)} />
          </div>
        </div>
      </div>
      <button type="button" aria-label="Close" onClick={close} className="t12 absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-bg-2 text-ink-2 hover:bg-bg-3 hover:text-ink">
        <RiCloseLine className="h-3 w-3" />
      </button>
    </Modal>
  );
}
