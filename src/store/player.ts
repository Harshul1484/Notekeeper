import { create } from "zustand";
import { db } from "../db/schema";
import { markPlayed, setPlayProgress, unplayedQueue } from "../db/playlist";
import { nextSpeed } from "../lib/audio";
import { toast } from "./ui";

/**
 * Listen playback on top of the browser's speechSynthesis. The summary is spoken
 * sentence by sentence; `progress` is the fraction of characters spoken so far,
 * updated from word-boundary events. Pause/seek/rate changes cancel the current
 * utterance and restart from the last word boundary.
 */
interface PlayerState {
  current: string | null;
  title: string;
  text: string;
  playing: boolean;
  rate: number;
  progress: number;
  play: (itemId: string) => Promise<void>;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  cycleRate: () => void;
  close: () => void;
}

let run = 0;
const synth = () => (typeof window !== "undefined" ? window.speechSynthesis : undefined);
const cancel = () => {
  run++;
  synth()?.cancel();
};
const sentences = (text: string) => text.match(/[^.!?\n]+[.!?]*\s*/g) ?? [text];

export const usePlayer = create<PlayerState>()((set, get) => {
  const save = () => {
    const { current, progress } = get();
    if (current) void setPlayProgress(current, progress);
  };

  const speak = (from: number) => {
    const { text, rate } = get();
    cancel();
    const id = run;
    const segs = sentences(text.slice(from));
    let base = from;
    const sayNext = () => {
      if (id !== run) return;
      const seg = segs.shift();
      if (seg === undefined) return finished();
      const u = new SpeechSynthesisUtterance(seg);
      u.rate = rate;
      u.onboundary = (e) => id === run && set({ progress: (base + e.charIndex) / text.length });
      u.onend = () => {
        if (id !== run) return;
        base += seg.length;
        set({ progress: Math.min(1, base / text.length) });
        save();
        sayNext();
      };
      u.onerror = (e) => {
        if (id !== run || e.error === "interrupted" || e.error === "canceled") return;
        set({ playing: false });
        toast({ type: "failed", title: "Playback failed", text: e.error });
      };
      synth()!.speak(u);
    };
    set({ playing: true });
    sayNext();
  };

  const finished = async () => {
    const id = get().current!;
    await markPlayed(id);
    const [first] = await unplayedQueue();
    if (first) void get().play(first.item_id);
    else get().close();
  };

  const neighbour = async (dir: 1 | -1) => {
    const q = await unplayedQueue();
    const i = q.findIndex((p) => p.item_id === get().current);
    const to = q[i + dir];
    if (to) void get().play(to.item_id);
    else if (dir === 1) get().close();
  };

  return {
    current: null,
    title: "",
    text: "",
    playing: false,
    rate: 1,
    progress: 0,
    play: async (itemId) => {
      if (!synth()) return void toast({ type: "failed", title: "Audio unavailable", text: "This browser can't read aloud." });
      const item = await db.items.get(itemId);
      if (!item?.ai_summary) return void toast({ type: "failed", title: "Audio unavailable", text: "This item does not have an audio summary." });
      if (get().current !== itemId) save();
      const entry = await db.playlist.get(itemId);
      const progress = entry && !entry.played_at && entry.play_progress < 0.98 ? entry.play_progress : 0;
      set({ current: itemId, title: item.title, text: item.ai_summary, progress });
      speak(Math.round(progress * item.ai_summary.length));
    },
    pause: () => {
      cancel();
      set({ playing: false });
      save();
    },
    toggle: () => (get().playing ? get().pause() : speak(Math.round(get().progress * get().text.length))),
    next: () => void neighbour(1),
    prev: () => void neighbour(-1),
    cycleRate: () => {
      const { playing, progress, text } = get();
      set({ rate: nextSpeed(get().rate) });
      if (playing) speak(Math.round(progress * text.length));
    },
    close: () => {
      cancel();
      save();
      set({ current: null, title: "", text: "", playing: false, progress: 0 });
    },
  };
});
