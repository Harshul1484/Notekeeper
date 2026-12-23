import { useMemo } from "react";

/** Faint twinkling star field behind the feed's empty states. */
export function Stars({ count = 200 }: { count?: number }) {
  const stars = useMemo(
    () => Array.from({ length: count }, (_, i) => ({ i, x: Math.random() * 100, y: Math.random() * 100, r: 0.6 + Math.random() * 0.7, d: Math.random() * 2 })),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-bg-2 opacity-40">
      <svg className="h-full w-full">
        {stars.map((s) => (
          <circle key={s.i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} className="fill-ink animate-[twinkle_3s_infinite]" style={{ animationDelay: `${s.d}s` }} />
        ))}
      </svg>
    </div>
  );
}
