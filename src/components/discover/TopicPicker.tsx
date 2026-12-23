import { RiFilterLine } from "@remixicon/react";
import { useEffect, useState } from "react";
import { rememberTopic, searchTopics, topicGroups, type Topic } from "../../lib/openalex";
import { cn } from "../../lib/util";
import { toast } from "../../store/ui";

type Group = { name: string; topics: Topic[] };

/** Subfield chips grouped by field (OpenAlex); the search box finds any finer topic. */
export function TopicPicker({ selected, onToggle }: { selected: string[]; onToggle: (name: string) => void }) {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [hits, setHits] = useState<Topic[] | null>(null);

  useEffect(() => {
    topicGroups().then(setGroups).catch((e: Error) => toast({ type: "failed", title: "Failed to load topics", text: e.message }));
  }, []);
  useEffect(() => {
    if (!q.trim()) return setHits(null);
    const ctl = new AbortController();
    const t = setTimeout(() => searchTopics(q.trim(), ctl.signal).then(setHits).catch((e: Error) => e.name !== "AbortError" && toast({ type: "failed", title: "Topic search failed", text: e.message })), 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  const shown: Group[] = hits ? [{ name: `Results for "${q.trim()}"`, topics: hits }] : (groups ?? []);
  const known = new Set(shown.flatMap((g) => g.topics.map((t) => t.name)));
  const mine = selected.filter((n) => !known.has(n)).map((name) => ({ key: "", name, group: null }));
  const all = mine.length ? [{ name: "Your topics", topics: mine }, ...shown] : shown;

  return (
    <div className="anim-fade my-[18px] flex flex-wrap">
      <div className="mb-[10px] flex w-[calc(100%-60px)] items-center justify-center gap-2 px-[15px] text-center text-[.9em] leading-none text-ink-2">
        <RiFilterLine className="-mt-px h-[17px] w-[17px]" />
        Customize your discovery feed by selecting categories you are interested in.
      </div>
      <div className="mb-[10px] flex w-[calc(100%-60px)] justify-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search any topic on OpenAlex…"
          aria-label="Search topics"
          className="h-8 w-[320px] rounded-pill bg-bg-2 px-4 text-[.9em] text-ink"
        />
      </div>
      {!groups && !hits && <div className="w-full py-6 text-center text-[.9em] text-ink-2">Loading topics…</div>}
      {all.map((g) => (
        <div key={g.name} className="flex flex-col rounded-lg p-[15px]">
          <div className="mb-[15px] flex items-center gap-[10px] px-[10px] whitespace-nowrap">
            <span>{g.name}</span>
            <div className="h-px w-full bg-bg-2" />
          </div>
          <div className="flex flex-wrap gap-2 text-[.95em]">
            {g.topics.map((t) => {
              const on = selected.includes(t.name);
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => {
                    if (t.key) rememberTopic(t);
                    onToggle(t.name);
                  }}
                  className={cn(
                    "inline-flex gap-2 rounded-pill py-1 pr-[18px] pl-[10px] whitespace-nowrap transition-all duration-150",
                    on ? "bg-primary-hover text-white hover:bg-primary" : "bg-bg-2 text-ink-2 hover:bg-bg-3 hover:text-ink",
                  )}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
