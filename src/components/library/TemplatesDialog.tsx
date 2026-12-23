import { RiCloseLine } from "@remixicon/react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { applyTemplate, TEMPLATES, type Template } from "../../lib/starter";
import { useUI } from "../../store/ui";
import { Modal } from "../ui/Modal";

const creates = (t: Template) => [t.item && "1 item", "1 notebook", `${t.pages.length} pages`, "1 canvas"].filter(Boolean).join(" · ");

/** "Start from a template": one card per template; picking one adds its category and opens it. */
export function TemplatesDialog() {
  const set = useUI((s) => s.set);
  const toast = useUI((s) => s.toast);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const close = () => set({ templatesOpen: false });
  const pick = async (t: Template) => {
    if (busy) return;
    setBusy(true);
    try {
      const cat = await applyTemplate(t.id);
      close();
      toast({ type: "success", title: `Added ${t.name}` });
      navigate(`/category/${cat.id}`);
    } catch (err) {
      setBusy(false);
      toast({ type: "failed", title: `Couldn't add ${t.name}`, text: (err as Error).message });
    }
  };

  return (
    <Modal label="Start from a template" onClose={close} className="max-w-[550px] rounded-[17px] bg-bg p-[17px]">
      <h2 className="m-0 font-serif text-[1.3em] font-[550] text-ink">Start from a template</h2>
      <p className="mt-[5px] mb-[15px] max-w-[95%] text-[14px] leading-[1.5] text-ink-2">
        Each template adds a category with a notebook and a canvas already set up. Rename anything, delete what you don't need.
      </p>
      <div className="flex flex-col gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={busy}
            onClick={() => pick(t)}
            className="t12 flex flex-col items-start gap-[3px] rounded-xl bg-bg-2 px-4 py-3 text-left hover:bg-bg-3 disabled:opacity-60"
          >
            <div className="font-medium text-ink">{t.name}</div>
            <div className="text-[13px] leading-[1.45] text-ink-2">{t.description}</div>
            <div className="text-[12px] text-ink-2 opacity-70">creates: {creates(t)}</div>
          </button>
        ))}
      </div>
      <button type="button" aria-label="Close" onClick={close} className="t12 absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-bg-2 text-ink-2 hover:bg-bg-3 hover:text-ink">
        <RiCloseLine className="h-3 w-3" />
      </button>
    </Modal>
  );
}
