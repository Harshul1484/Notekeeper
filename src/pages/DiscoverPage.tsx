import { RiFilterLine, RiLoader4Line, RiSearchLine, RiSparklingLine } from "@remixicon/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Stars } from "../components/discover/Stars";
import { TopicPicker } from "../components/discover/TopicPicker";
import { WorkRow } from "../components/discover/WorkRow";
import { filterFor, latestWorks, searchWorks, topicColor, type Work } from "../lib/openalex";
import { useSettings } from "../lib/settings";
import { cn, plural } from "../lib/util";
import { toast } from "../store/ui";

/** `/discover` — real-time paper search plus a daily feed per saved topic, both from OpenAlex. */
export function DiscoverPage() {
  const topics = useSettings((s) => s.discoverTopics);
  const setSettings = useSettings((s) => s.set);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<{ query: string; works: Work[] } | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [feed, setFeed] = useState<Record<string, Work[]> | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const search = useCallback(async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      setResults({ query: q, works: await searchWorks(q) });
    } catch (e) {
      toast({ type: "failed", title: "Search failed", text: (e as Error).message });
    } finally {
      setSearching(false);
    }
  }, [query]);
  const clear = () => {
    setQuery("");
    setResults(null);
    input.current?.blur();
  };
  const toggleTopic = (name: string) => setSettings({ discoverTopics: topics.includes(name) ? topics.filter((t) => t !== name) : [...topics, name] });

  useEffect(() => {
    if (topics.length === 0) return setFeed(null);
    let stale = false;
    setLoading(true);
    Promise.all(topics.map(async (t) => [t, await latestWorks(await filterFor(t))] as const))
      .then((pairs) => !stale && setFeed(Object.fromEntries(pairs)))
      .catch((e: Error) => !stale && toast({ type: "failed", title: "Failed to load feed", text: e.message }))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [topics]);

  const total = feed ? Object.values(feed).reduce((n, w) => n + w.length, 0) : 0;
  let body: ReactNode;
  if (results) {
    body = (
      <Section title={`Results for "${results.query}"`}>
        {results.works.length === 0 && <div className="py-6 text-center text-[.9em] text-ink-2">No papers found.</div>}
        {results.works.map((w) => <WorkRow key={w.id} work={w} isSearchResult />)}
      </Section>
    );
  } else if (showPicker) {
    body = null;
  } else if (topics.length === 0) {
    body = (
      <Empty heading="Discover new research, curated daily." onCustomize={() => setShowPicker(true)}>
        Setup your feed by selecting categories you are interested in from the filters.
      </Empty>
    );
  } else if (loading && !feed) {
    body = topics.map((t) => (
      <Section key={t} title={t}>
        {[0, 1, 2].map((i) => <div key={i} className="h-[50px] w-full animate-pulse rounded-[9px] bg-card" />)}
      </Section>
    ));
  } else if (feed && total === 0) {
    body = (
      <Empty heading="No results found" onCustomize={() => setShowPicker(true)}>
        We couldn't find any research matching your criteria today. Try again tomorrow or add other categories to your feed.
      </Empty>
    );
  } else if (feed) {
    body = (
      <>
        <div className="mb-[25px] flex w-[calc(100%-60px)] items-center justify-center gap-2 px-[15px] text-center text-[.9em] leading-none text-ink-2">
          <RiSparklingLine className="-mt-px h-[17px] w-[17px]" />
          Today's discovery feed brings you {plural(total, "paper")} and articles from {plural(Object.keys(feed).length, "category").replace("categorys", "categories")}.
        </div>
        {Object.entries(feed).map(([t, works]) => (
          <Section key={t} title={t}>
            {works.map((w) => <WorkRow key={w.id} work={w} category={t} color={topicColor(t)} />)}
          </Section>
        ))}
      </>
    );
  }

  return (
    <div className="h-auto w-full">
      <div className="flex h-[46px] items-center gap-[10px]">
        <div className="min-w-0 flex-[1_0_auto]">
          <div
            role="search"
            className={cn(
              "relative flex h-[46px] items-center rounded-pill border border-line bg-black/5 dark:bg-white/5",
              searching && "border-primary animate-[searchPulse_2s_ease-in-out_infinite]",
              results && "border-primary bg-primary/[.03] dark:bg-primary/[.03]",
            )}
          >
            <RiSearchLine className="ml-[15px] h-5 w-5 text-primary" aria-hidden />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => (e.key === "Enter" ? void search() : e.key === "Escape" && clear())}
              placeholder="Search millions of research papers and articles in real-time"
              aria-label="Search papers"
              autoComplete="off"
              spellCheck={false}
              className="absolute left-0 w-full bg-transparent py-[10px] pr-[22px] pl-[45px] text-ink"
            />
            <div className="absolute top-0 right-0 flex h-full items-center justify-center gap-[10px] pr-[7px] text-[.9em] text-ink-2">
              {searching && <RiLoader4Line className="h-4 w-4 animate-spin" role="status" aria-label="Searching" />}
              {results ? (
                <button type="button" onClick={clear} aria-label="Clear search results" className="t12 flex items-center justify-center gap-1.5 rounded-pill bg-bg-2 px-4 py-1 text-ink-2 hover:bg-bg-3 hover:text-ink">
                  Clear
                </button>
              ) : query.trim() ? (
                <button type="button" onClick={() => void search()} aria-label="Search papers" className="t12 flex items-center justify-center gap-1.5 rounded-pill bg-primary px-3 py-1 font-medium text-white hover:bg-primary-hover">
                  Search
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowPicker((p) => !p)}
          aria-label="Customize feed"
          aria-pressed={showPicker}
          className={cn("t12 relative flex h-10 w-10 items-center justify-center rounded-pill border-2 border-line text-ink-2 hover:border-primary hover:text-ink", showPicker && "border-primary")}
        >
          <RiFilterLine className="h-4 w-4" />
        </button>
      </div>
      <div className="my-[18px]">
        {showPicker && !results && <TopicPicker selected={topics} onToggle={toggleTopic} />}
        <div className="flex flex-col">{body}</div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-[30px]">
      <div className="mb-[15px] flex items-center gap-[10px] px-[10px] whitespace-nowrap">
        {title}
        <div className="h-px w-full bg-bg-2" />
      </div>
      <div className="flex flex-col gap-[7px]">{children}</div>
    </div>
  );
}

function Empty({ heading, children, onCustomize }: { heading: string; children: ReactNode; onCustomize: () => void }) {
  return (
    <div className="relative flex h-[calc(100vh-150px)] w-full items-center justify-center overflow-hidden rounded-[17px]">
      <Stars />
      <div className="relative max-w-[600px] text-center">
        <div className="font-serif text-[1.8em] leading-[1.4]">{heading}</div>
        <div className="mx-auto mt-[10px] max-w-[400px] text-[.95em] text-ink-2">
          <div>{children}</div>
          <button type="button" onClick={onCustomize} className="mt-5 rounded-pill bg-primary px-[17px] py-[10px] leading-none text-white hover:bg-primary-hover">
            Customize
          </button>
        </div>
      </div>
    </div>
  );
}
