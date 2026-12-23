import { RiAddLine } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { db } from "../../db/schema";
import { createNotebook, notebooksIn } from "../../db/notebooks";
import { relativeDay } from "../ai/ThreadChat";

/** "Notebooks (N)  + Create ———" header shared by the notebooks and canvases tabs. */
export function TabHead({ label, onCreate }: { label: string; onCreate: () => void }) {
  return (
    <div className="flex w-full cursor-default items-center gap-3.5 px-2.5 py-3 text-[.9em] font-[450] whitespace-nowrap">
      {label}
      <button type="button" onClick={onCreate} className="t12 flex items-center gap-[5px] rounded-pill border border-bg-2 py-[7px] pr-3 pl-[11px] leading-none font-normal hover:bg-bg-2">
        <RiAddLine className="-mt-px h-[11px] w-[11px]" /> Create
      </button>
      <div className="my-5 h-px w-full flex-1 bg-bg-2" />
    </div>
  );
}

export function TabEmpty({ children }: { children: ReactNode }) {
  return <div className="flex w-full text-left text-[.9em] text-ink-2 opacity-70">{children}</div>;
}

export function Sep() {
  return <span className="h-[3px] w-[3px] rounded-pill bg-ink-2 opacity-50" />;
}

export function NotebooksTab({ categoryId }: { categoryId: string }) {
  const navigate = useNavigate();
  const notebooks = useLiveQuery(() => notebooksIn(categoryId), [categoryId]);
  const pageCounts = useLiveQuery(async () => {
    const counts: Record<string, number> = {};
    for (const p of await db.pages.toArray()) counts[p.notebook_id] = (counts[p.notebook_id] ?? 0) + 1;
    return counts;
  }, []);
  if (!notebooks || !pageCounts) return null;

  const create = async () => {
    const nb = await createNotebook(categoryId);
    navigate(`/category/${categoryId}/notebook/${nb.id}`);
  };

  return (
    <div className="flex w-full flex-col">
      <TabHead label={`Notebooks (${notebooks.length})`} onCreate={create} />
      {notebooks.length === 0 && <TabEmpty>Explore questions, connect ideas across papers and items, take notes.</TabEmpty>}
      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(185px,1fr))] gap-3 pb-[5px]">
        {notebooks.map((nb) => (
          <button
            key={nb.id}
            type="button"
            onClick={() => navigate(`/category/${categoryId}/notebook/${nb.id}`)}
            className="t12 relative flex h-[245px] w-full flex-col justify-between gap-2 overflow-hidden rounded-[8px_8px_20px_20px] bg-card p-[5px] text-ink hover:bg-bg-2"
          >
            <div className="m-px h-px border-b border-bg-3" />
            <div className="px-2 pb-2 text-center font-serif text-[1em] leading-[1.3] font-medium">{nb.title}</div>
            <div className="flex items-center justify-center gap-1.5 px-2.5 py-[5px] text-[.8em] text-ink-2">
              {pageCounts[nb.id] ?? 0} pages <Sep /> {relativeDay(nb.updated_at)}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
