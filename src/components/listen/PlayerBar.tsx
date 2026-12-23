import { RiCloseLine, RiPauseFill, RiPlayFill, RiSkipBackFill, RiSkipForwardFill } from "@remixicon/react";
import { useMemo } from "react";
import { estimateDuration, formatTime, waveform } from "../../lib/audio";
import { usePlayer } from "../../store/player";

/** Floating bottom player: play/pause, prev/next, speed, title, waveform with the heard part filled, time, close. */
export function PlayerBar() {
  const { current, title, text, playing, rate, progress, toggle, next, prev, cycleRate, close } = usePlayer();
  const bars = useMemo(() => waveform(title || current || ""), [title, current]);
  if (!current) return null;
  const duration = estimateDuration(text, rate);
  const layer = bars.map((h, i) => <div key={i} className="min-w-[2px] max-w-[5px] flex-[1_1_5px] rounded-[2.5px] bg-bg-3" style={{ height: `${h * 100}%` }} />);
  const nav = "flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full text-ink-2 transition-all duration-150 hover:bg-bg-2 hover:text-ink active:scale-95";
  return (
    <div className="fixed bottom-[15px] left-1/2 z-[1000] w-[640px] -translate-x-1/2 rounded-pill border border-line bg-bg p-[6px] shadow-[0_4px_8px_rgba(0,0,0,.1)] select-none">
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-ink text-bg transition-all duration-150 hover:scale-105 hover:brightness-110 active:scale-[.98]">
          {playing ? <RiPauseFill className="h-[18px] w-[18px]" /> : <RiPlayFill className="ml-[2px] h-[18px] w-[18px]" />}
        </button>
        <button type="button" onClick={prev} aria-label="Previous" className={nav}><RiSkipBackFill className="h-3 w-3" /></button>
        <button type="button" onClick={next} aria-label="Next" className={nav}><RiSkipForwardFill className="h-3 w-3" /></button>
        <button type="button" onClick={cycleRate} title="Playback speed" className="flex h-7 min-w-[36px] flex-none items-center justify-center rounded-pill bg-bg-2 px-2 text-[.8em] font-semibold text-ink-2 transition-all duration-150 hover:bg-bg-3 hover:text-ink active:scale-95">
          {rate}x
        </button>
        <div className="max-w-[120px] min-w-0 flex-shrink truncate text-[.8em] font-medium text-ink">{title}</div>
        <div className="relative mx-[5px] h-9 min-w-0 flex-1 overflow-hidden">
          <div className="absolute inset-0 flex items-center gap-[2px]">{layer}</div>
          <div className="absolute inset-0 flex items-center gap-[2px] [&>div]:bg-ink" style={{ clipPath: `inset(0 ${100 - progress * 100}% 0 0)` }}>{layer}</div>
        </div>
        <span className="flex-none text-[.8em] font-medium text-ink-2 tabular-nums whitespace-nowrap">
          {formatTime(progress * duration)} / {formatTime(duration)}
        </span>
        <button type="button" onClick={close} aria-label="Close player" className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-bg-2 text-ink-2 transition-all duration-150 hover:bg-line hover:text-ink">
          <RiCloseLine className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
