import {
  RiArchiveLine,
  RiArrowRightLine,
  RiCloudLine,
  RiCompass3Line,
  RiGithubFill,
  RiHeadphoneLine,
  RiMagicLine,
  RiSparkling2Line,
} from "@remixicon/react";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router";
import canvasDark from "../../docs/assets/mockup-canvas-dark.webp";
import canvasLight from "../../docs/assets/mockup-canvas-light.webp";
import libraryDark from "../../docs/assets/mockup-library-dark.webp";
import libraryLight from "../../docs/assets/mockup-library-light.webp";
import notebookDark from "../../docs/assets/mockup-notebook-dark.webp";
import notebookLight from "../../docs/assets/mockup-notebook-light.webp";
import readerDark from "../../docs/assets/mockup-reader-dark.webp";
import readerLight from "../../docs/assets/mockup-reader-light.webp";
import { Logo } from "../components/ui/Logo";
import { useSettings } from "../lib/settings";
import { cn } from "../lib/util";

export const REPO_URL = "https://github.com/Harshul1484/Notekeeper";
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

const SHOTS = {
  library: [libraryLight, libraryDark],
  reader: [readerLight, readerDark],
  notebook: [notebookLight, notebookDark],
  canvas: [canvasLight, canvasDark],
} as const;

const primaryLink = "inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-[14px] font-medium text-bg no-underline hover:opacity-90";
const secondaryLink = "inline-flex h-10 items-center gap-2 rounded-lg bg-bg-2 px-4 text-[14px] font-medium text-ink-2 no-underline hover:text-ink";
const navLink = "rounded-lg px-3 py-1.5 text-[14px] text-ink-2 no-underline hover:bg-bg-2 hover:text-ink";

/** The page scrolls inside its own box: the app shell keeps <body> from scrolling. */
function DocShell({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Notekeeper`;
    return () => {
      document.title = "Notekeeper";
    };
  }, [title]);
  return (
    <div className="selectable h-dvh overflow-y-auto bg-bg text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1100px] items-center gap-2 px-5">
          <Link to="/brochure" className="mr-auto flex items-center gap-2 text-[16px] font-medium text-ink no-underline">
            <Logo className="size-7" />
            Notekeeper
          </Link>
          <Link to="/brochure" className={navLink}>
            Brochure
          </Link>
          <Link to="/guide" className={navLink}>
            User guide
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={cn(navLink, "max-sm:hidden")}>
            GitHub
          </a>
          <Link to="/" className={cn(primaryLink, "ml-2 h-9")}>
            Open Notekeeper
          </Link>
        </div>
      </header>
      {children}
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-6 text-[13px] text-ink-2">
          <span>© 2026 Notekeeper</span>
          <Link to="/guide" className="no-underline hover:text-ink">
            User guide
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="no-underline hover:text-ink">
            Source on GitHub
          </a>
          <a href={LICENSE_URL} target="_blank" rel="noreferrer" className="no-underline hover:text-ink">
            Terms of use (MIT License)
          </a>
        </div>
      </footer>
    </div>
  );
}

/** A README mockup in the app's current theme. */
function Shot({ name, alt, className }: { name: keyof typeof SHOTS; alt: string; className?: string }) {
  const dark = useSettings((s) => s.theme === "dark");
  return <img src={SHOTS[name][dark ? 1 : 0]} alt={alt} loading="lazy" className={cn("w-full rounded-2xl border border-line", className)} />;
}

// ---------- Brochure ----------

const EXTRAS = [
  { icon: RiCompass3Line, title: "Discover", text: "Search the literature through OpenAlex and get a daily feed from topics you pick. One click adds a result to your library." },
  { icon: RiHeadphoneLine, title: "Listen", text: "Turn papers into spoken summaries and play them from a queue while you walk, cook or commute." },
  { icon: RiSparkling2Line, title: "Your own AI", text: "Ask about a paper, a highlight or a canvas with any OpenAI-compatible model: Ollama on your machine, OpenAI or OpenRouter." },
  { icon: RiCloudLine, title: "Sync, if you want it", text: "Sign in with an email link or Google and your library, PDFs included, follows you to every device." },
  { icon: RiMagicLine, title: "Starter pack", text: "Start from a ready-made setup for a literature review, a thesis chapter or a reading group." },
  { icon: RiArchiveLine, title: "Your data, portable", text: "Export everything as a .zip, notes and PDFs included, and import it anywhere." },
];

function Feature({ title, text, shot, alt, flip }: { title: string; text: string; shot: keyof typeof SHOTS; alt: string; flip?: boolean }) {
  return (
    <section className={cn("mx-auto grid max-w-[1100px] items-center gap-8 px-5 py-14", flip ? "md:grid-cols-[3fr_2fr]" : "md:grid-cols-[2fr_3fr]")}>
      <div className={cn(flip && "md:order-2")}>
        <h2 className="font-serif text-[1.9em] leading-tight font-medium">{title}</h2>
        <p className="mt-3 text-[16px] leading-[1.6] text-ink-2">{text}</p>
      </div>
      <Shot name={shot} alt={alt} />
    </section>
  );
}

export function BrochurePage() {
  return (
    <DocShell title="Brochure">
      <section className="mx-auto max-w-[1100px] px-5 pt-16 pb-6 text-center">
        <Logo className="mx-auto size-16" />
        <h1 className="mx-auto mt-6 max-w-[760px] font-serif text-[2.9em] leading-[1.1] font-medium">Read, annotate and connect the papers you read.</h1>
        <p className="mx-auto mt-5 max-w-[620px] text-[17px] leading-[1.6] text-ink-2">
          Notekeeper is a free library for your papers that runs in the browser. Import a paper, highlight it, ask your own AI about it, and pull your ideas together in notebooks and canvases.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className={primaryLink}>
            Open Notekeeper <RiArrowRightLine className="size-4" />
          </Link>
          <Link to="/guide" className={secondaryLink}>
            Read the user guide
          </Link>
        </div>
        <Shot name="library" alt="A category in Notekeeper with author chips and paper cards" className="mt-12" />
      </section>

      <Feature
        title="A reader made for annotating"
        shot="reader"
        alt="The reader with a highlighted sentence and its annotation card"
        text="Select text to highlight it in one of five colours, or hold Alt and drag to capture a figure. Every highlight becomes a card you can comment on, or hand to AI with Explain, Why and Define. The reader remembers where you stopped."
      />
      <Feature
        flip
        title="Notebooks that know your library"
        shot="notebook"
        alt="A notebook page with headings, a list and a checklist"
        text="Write in pages with headings, lists and checklists. Mention a paper with @ to cite it, keep each page's sources beside it, and talk the page through with AI."
      />
      <Feature
        title="Canvases for connecting ideas"
        shot="canvas"
        alt="A canvas with note cards and a paper card"
        text="Lay out notes, papers, images and videos on an endless dotted board. Pan, zoom and rearrange until the argument takes shape, or let AI sketch a topic map to start from."
      />

      <section className="mx-auto max-w-[1100px] px-5 py-14">
        <h2 className="text-center font-serif text-[1.9em] font-medium">Also in the box</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EXTRAS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-line bg-bg-2/50 p-5">
              <Icon className="size-6 text-ink-2" />
              <h3 className="mt-3 text-[16px] font-medium">{title}</h3>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-2">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[760px] px-5 py-14 text-center">
        <h2 className="font-serif text-[1.9em] font-medium">Free, and yours</h2>
        <p className="mt-4 text-[16px] leading-[1.65] text-ink-2">
          Every feature is free: no plans, no credits, no trial. Your library lives in your browser, and an account is only needed for sync. AI runs on the model you choose, with your own key. Notekeeper is open
          source under the MIT License.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className={primaryLink}>
            Start reading <RiArrowRightLine className="size-4" />
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={secondaryLink}>
            <RiGithubFill className="size-4" /> View the source
          </a>
        </div>
      </section>
    </DocShell>
  );
}

// ---------- User guide ----------

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-md border border-line bg-bg-2 px-1.5 py-px font-mono text-[.85em] text-ink">{children}</kbd>
);

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "start",
    title: "Getting started",
    body: (
      <>
        <p>
          Open Notekeeper and the walkthrough introduces the app. When it ends, a <b>Getting started</b> category appears with a welcome paper, a notebook that explains each part of the app, and an ideas
          canvas. Click around in it, then delete it from the sidebar whenever you like.
        </p>
        <p>
          To set up a project in one go, click the wand next to <b>New category</b> and pick a template: <b>Literature review</b>, <b>Thesis chapter</b> or <b>Reading group</b>. Each adds a category with
          notebooks and a canvas laid out for that kind of work.
        </p>
      </>
    ),
  },
  {
    id: "categories",
    title: "Organise with categories",
    body: (
      <>
        <p>
          Categories hold your papers, notebooks and canvases. Click <b>New category</b> in the sidebar to add one, then give it a name, a colour and a description. Drag categories to reorder them, or drop
          one onto another to nest it one level deep.
        </p>
        <p>
          A category has three tabs: <b>Items</b>, <b>Notebooks</b> and <b>Canvases</b>. Under Items you'll find author chips to filter by, a <b>New items</b> shelf for papers you haven't opened, and a
          list you can show as cards or rows and sort. Deleting a category moves its papers to <b>Uncategorized</b>.
        </p>
      </>
    ),
  },
  {
    id: "adding",
    title: "Add papers",
    body: (
      <>
        <p>
          Click <b>Add item</b> and paste a link (arXiv, bioRxiv, PubMed Central, a DOI or any PDF address), or drop PDF files onto the dialog. Notekeeper downloads the PDF and fills in the title, authors,
          year, abstract and a cover.
        </p>
        <p>
          Right-click a paper to open it, move it to another category, add it to your <b>Reading list</b>, or send it to the <b>Trash</b>, where you can restore it later. Press <Kbd>Ctrl/⌘ K</Kbd> to search
          everything.
        </p>
      </>
    ),
  },
  {
    id: "reading",
    title: "Read and annotate",
    body: (
      <>
        <p>
          Click a paper to open the reader. Select text and pick a colour to highlight it. For a figure or an equation, hold <Kbd>Alt</Kbd> and drag, or turn on <b>Area highlight</b> (the pen) in the
          toolbar at the bottom right.
        </p>
        <p>
          Each highlight gets an annotation card in the margin. Write a comment, or ask AI to <b>Explain</b>, say <b>Why</b> it matters, or <b>Define</b> a term. The asterisk shows or hides the cards; the
          scrollbar marks where they are. Zoom with the plus and minus buttons. Next time you open the paper, the reader offers to take you back to where you stopped.
        </p>
      </>
    ),
  },
  {
    id: "panel",
    title: "The item panel",
    body: (
      <p>
        Open the notes button at the top of the reader for the item panel. <b>Ask AI</b> keeps threads of questions about the paper, <b>Notes</b> is a free-form page with AI summary templates, and{" "}
        <b>Annotations</b> lists every highlight and comment in order.
      </p>
    ),
  },
  {
    id: "notebooks",
    title: "Write in notebooks",
    body: (
      <>
        <p>
          A notebook is a set of numbered pages, listed down the left edge; <b>+</b> adds a page. Select text for the format toolbar, use headings, lists and checklists, and type <Kbd>@</Kbd> to mention a
          paper from your library.
        </p>
        <p>
          <b>Sources</b> at the top right collects the papers a page draws on, and <b>Talk to AI</b> discusses the page with those sources in mind.
        </p>
      </>
    ),
  },
  {
    id: "canvases",
    title: "Think on canvases",
    body: (
      <>
        <p>
          Right-click an empty spot to add a <b>Note</b>, an <b>Item</b> from your library, an <b>Image</b> or a <b>Video</b>. Double-click a note to edit it, drag a card to move it, and pull its corner to
          resize. Hold <Kbd>Space</Kbd> and drag to pan, and scroll to zoom.
        </p>
        <p>
          The same menu has AI helpers: <b>Ask a question</b>, <b>Explore an idea</b> and <b>Create topic map</b>. Everything saves as you go.
        </p>
      </>
    ),
  },
  {
    id: "discover",
    title: "Discover and Listen",
    body: (
      <p>
        <b>Discover</b> searches the literature through OpenAlex. Pick topics to get a fresh feed each day, and add any result to a category in one click. <b>Listen</b> turns papers into spoken
        summaries; queue them up and play them from the player bar.
      </p>
    ),
  },
  {
    id: "ai",
    title: "Connect your AI",
    body: (
      <>
        <p>
          The AI features use a model you choose. Open <b>Settings → AI provider</b>, turn it on, and pick a preset: <b>Ollama</b> (runs on your machine), <b>OpenAI</b> or <b>OpenRouter</b>. Any other
          OpenAI-compatible chat completions endpoint works too. Add a token if the endpoint needs one, then click <b>Test connection</b>.
        </p>
        <p>For good answers, use a model with at least 14B parameters and a context of 12,000 tokens or more.</p>
      </>
    ),
  },
  {
    id: "sync",
    title: "Sync across devices",
    body: (
      <p>
        Open <b>Settings → Account</b> and sign in with an email link or with Google. Your whole library, PDFs included, then syncs to every browser where you sign in. If you go offline you can keep working;
        changes sync when you're back. <b>Sync now</b> runs a sync straight away.
      </p>
    ),
  },
  {
    id: "data",
    title: "Back up your data",
    body: (
      <p>
        In <b>Settings → Backup &amp; data</b>, <b>Export</b> saves every item, note, annotation and PDF as a .zip. <b>Import</b> replaces your library with the contents of a backup. <b>Delete</b> removes
        everything from this browser.
      </p>
    ),
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    body: (
      <table className="w-full text-left text-[15px]">
        <tbody className="divide-y divide-line">
          {(
            [
              ["Search your library", "Ctrl/⌘ K"],
              ["Open settings", "Ctrl/⌘ ,"],
              ["Area highlight in the reader", "Alt + drag"],
              ["Pan a canvas", "Space + drag"],
              ["Mention a paper in a notebook", "@"],
            ] as const
          ).map(([what, keys]) => (
            <tr key={what}>
              <td className="py-2.5 pr-4">{what}</td>
              <td className="py-2.5 text-right">
                <Kbd>{keys}</Kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    body: (
      <p>
        Your library is stored in your browser. If you sign in, it is also stored in your account so it can sync; nobody else can read it. AI requests go only to the endpoint you configure. Notekeeper is open
        source under the MIT License, so you can check all of this in the code.
      </p>
    ),
  },
];

export function GuidePage() {
  return (
    <DocShell title="User guide">
      <div className="mx-auto grid max-w-[1100px] gap-10 px-5 py-12 md:grid-cols-[200px_1fr]">
        <nav aria-label="Guide sections" className="max-md:hidden">
          <div className="sticky top-20 flex flex-col gap-0.5">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="rounded-lg px-3 py-1.5 text-left text-[14px] text-ink-2 hover:bg-bg-2 hover:text-ink"
              >
                {s.title}
              </button>
            ))}
          </div>
        </nav>
        <article className="max-w-[680px]">
          <h1 className="font-serif text-[2.4em] leading-tight font-medium">User guide</h1>
          <p className="mt-3 text-[17px] leading-[1.6] text-ink-2">Everything Notekeeper does, and how to do it.</p>
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-20 border-t border-line pt-8 mt-10 first-of-type:mt-8">
              <h2 className="font-serif text-[1.55em] font-medium">{s.title}</h2>
              <div className="mt-3 flex flex-col gap-3 text-[16px] leading-[1.65] text-ink-2 [&_b]:font-medium [&_b]:text-ink">{s.body}</div>
            </section>
          ))}
        </article>
      </div>
    </DocShell>
  );
}
