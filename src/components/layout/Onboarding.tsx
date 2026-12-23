import { RiAddLine, RiSparklingFill } from "@remixicon/react";
import { useNavigate } from "react-router";
import { useSettings } from "../../lib/settings";
import { seedFirstRun } from "../../lib/starter";
import { cn } from "../../lib/util";
import { useUI } from "../../store/ui";
import { Logo } from "../ui/Logo";

const STEPS = 4;
const nextClass =
  "t12 inline-flex items-center rounded-pill bg-primary px-[17px] py-[10px] text-[.9em] leading-none font-medium text-white hover:bg-primary-hover";

/** First-run carousel over a dimmed overlay: Get started → Features → Disclaimer → Set up AI. */
export function Onboarding() {
  const step = useUI((s) => s.onboardingStep);
  const setUI = useUI((s) => s.set);
  const navigate = useNavigate();
  const finish = () => {
    useSettings.getState().set({ onboarded: true });
    setUI({ onboardingStep: 0 });
    // An empty library gets the Getting started tour.
    // The tour is a convenience: if seeding fails the app is still usable, so log rather than block.
    seedFirstRun()
      .then((id) => id && navigate(`/category/${id}`))
      .catch((err) => console.warn("Starter pack not added", err));
  };
  const next = () => (step < STEPS - 1 ? setUI({ onboardingStep: step + 1 }) : finish());
  const openSettings = () => {
    finish();
    setUI({ settingsOpen: true });
  };
  const cards = [
    <GetStarted key="1" next={next} />,
    <Features key="2" next={next} />,
    <Disclaimer key="3" next={next} />,
    <SetUpAI key="4" skip={finish} settings={openSettings} />,
  ];
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center">
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative h-[600px] w-[450px] rounded-[17px] text-ink-2">
        <div key={step} className="anim-slide-in">
          {cards[step]}
        </div>
        <div className="absolute bottom-0 left-0 z-[105] flex w-full items-center justify-center gap-[7px] p-7">
          {cards.map((_, i) => (
            <div key={i} className={cn("t12 size-2 rounded-pill bg-black/30", i === step && "scale-125 bg-black/70")} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The 450×600 card: a 4px inset cover + gradient, a header chip hanging from the top, centered content. */
function Card({
  header,
  cover,
  gradient,
  tint,
  wide,
  plainHeader,
  children,
}: {
  header: string;
  cover?: string;
  gradient: string;
  tint?: boolean;
  wide?: boolean;
  plainHeader?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-[600px] w-[450px] flex-col items-center justify-between gap-4 overflow-hidden rounded-[17px] pb-[25px] text-center leading-none text-ink-2 select-none",
        tint ? "bg-bg-2" : "bg-bg",
        wide ? "px-8" : "px-[22px] pt-1",
      )}
    >
      {cover && <div className={cn("absolute top-1 left-1 h-[calc(100%-8px)] w-[calc(100%-8px)] rounded-[14px]", cover)} />}
      <div className={cn("absolute top-1 left-1 h-[calc(100%-8px)] w-[calc(100%-8px)] rounded-[14px]", gradient)} />
      <div
        className={cn(
          "relative flex items-center rounded-b-[12px] px-[11px] text-[.85em] font-medium text-ink uppercase",
          plainHeader ? "bg-bg" : "bg-bg-2",
          wide ? "py-[7px]" : "pt-[5px] pb-[7px]",
        )}
      >
        {header}
      </div>
      <div className="relative flex flex-col">{children}</div>
      <div />
    </div>
  );
}

const AppIcon = ({ size }: { size: number }) => (
  <div className="grid place-items-center rounded-[22%] bg-[#0b0b0b] text-green" style={{ width: size, height: size }}>
    <Logo className="size-[62%] rounded-[14px]" />
  </div>
);

function GetStarted({ next }: { next: () => void }) {
  return (
    <Card header="Get started" plainHeader cover="onboarding-sky" gradient="bg-linear-to-b from-transparent to-bg to-50%">
      <div className="flex justify-center">
        <AppIcon size={72} />
      </div>
      <div className="mt-[7px] text-[1.2em] font-medium text-ink">Notekeeper</div>
      <div className="mx-auto mt-3 max-w-[240px] text-[.9em] leading-normal font-[450]">
        To ignite curiosity, inspire innovation, and expand horizons through deeper insights into research.
      </div>
      <div className="mt-[30px]">
        <button type="button" className={nextClass} onClick={next}>
          Continue
        </button>
      </div>
    </Card>
  );
}

const FEATURES = [
  ["Collect and organize", "Keep your research items and associated knowledge organized and useful."],
  ["Annotate and take notes", "Take notes, highlight text, and annotate research items."],
  ["Study with AI", "Accelerate your learning and research with AI-powered tools."],
];

function Features({ next }: { next: () => void }) {
  return (
    <Card header="Features" tint cover="onboarding-sky opacity-20" gradient="bg-linear-to-t from-transparent to-bg to-50%">
      <div className="flex flex-col gap-5">
        {FEATURES.map(([name, des], i) => (
          <div key={name} className="contents">
            {i > 0 && <div className="mx-auto h-px w-1/2 bg-black/10" />}
            <div>
              <div className="font-[450] text-ink">{name}</div>
              <div className="mx-auto mt-[6px] max-w-[240px] text-[.85em] leading-normal font-[450]">{des}</div>
            </div>
          </div>
        ))}
        <button type="button" className={cn(nextClass, "mx-auto my-[30px] px-[18px]")} onClick={next}>
          Continue
        </button>
      </div>
    </Card>
  );
}

function Disclaimer({ next }: { next: () => void }) {
  return (
    <Card header="Disclaimer" wide gradient="bg-bg">
      <div className="flex flex-col gap-[15px]">
        <RiSparklingFill className="mb-[15px] size-[30px] self-center" />
        <div className="max-w-[300px] self-center text-[1.1em] leading-[1.4] font-[450]">
          Notekeeper uses AI to generate summaries and help you discover new knowledge.
        </div>
        <div className="mb-4 max-w-[300px] self-center text-[.9em] leading-[1.4] font-[450] text-ink">
          It is important to acknowledge that while AI is generally correct and helpful, it can sometimes be wrong. Use AI as a starting point and
          always verify important information.
        </div>
        <button type="button" className={cn(nextClass, "mx-auto my-[30px] px-[18px]")} onClick={next}>
          Acknowledge
        </button>
      </div>
    </Card>
  );
}

function SetUpAI({ skip, settings }: { skip: () => void; settings: () => void }) {
  return (
    <Card header="Set up AI" wide tint gradient="bg-bg">
      <div className="mb-5 flex items-center justify-center gap-3">
        <AppIcon size={60} />
        <RiAddLine className="size-[15px] opacity-60" />
        <div className="relative ml-[5px] flex size-[50px] items-center justify-center rounded-xl border-2 border-[#9e52c9] p-[5px]">
          <RiSparklingFill className="mt-[-14px] size-[18px] text-[#9e52c9]" />
          <span className="absolute bottom-0 rounded-t-[7px] bg-[#9e52c9] px-[5px] pt-1 pb-px text-[.7em] font-semibold text-bg uppercase">AI</span>
        </div>
      </div>
      <div className="mb-2 max-w-[300px] self-center text-[1.1em] leading-[1.45] font-medium text-ink">
        Unlock Ask AI, summaries and more with your own AI
      </div>
      <div className="mx-auto mb-5 max-w-[80%] text-[.9em] leading-[1.46] font-[450]">
        Connect any OpenAI-compatible endpoint — Ollama on your machine, OpenAI or OpenRouter. Your key stays in this browser.
      </div>
      <button type="button" className={cn(nextClass, "mx-auto my-[10px] px-[18px] py-[11px] font-[550]")} onClick={settings}>
        Set up AI
      </button>
      <button
        type="button"
        className="t12 mx-auto rounded-pill px-[18px] py-[10px] text-[.9em] leading-none font-medium whitespace-nowrap hover:bg-[rgba(85,66,24,.1)] hover:text-ink"
        onClick={skip}
      >
        Skip, or do later →
      </button>
    </Card>
  );
}
