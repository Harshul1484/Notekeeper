import { HIGHLIGHT_COLORS } from "../../db/annotations";

/** "#57c785" → "87, 199, 133" for rgba() with a variable alpha. */
export function rgbOf(hex: string) {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return Number.isNaN(n) ? "242, 201, 76" : `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/** The five highlight colour dots used by the selection bubble and the focused-annotation toolbar. */
export function Swatches({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex h-[34px] items-center gap-[3px] border-r border-line px-[5px]">
      {HIGHLIGHT_COLORS.map((c) => {
        const active = c.value === value;
        return (
          <button
            key={c.value}
            type="button"
            title={c.name}
            onClick={() => onChange(c.value)}
            className="t12 box-content h-[18px] w-[18px] rounded-pill bg-clip-padding"
            style={{
              background: c.value,
              borderStyle: "solid",
              borderWidth: active ? 3 : 2,
              borderColor: active ? `color-mix(in srgb, ${c.value} 48%, #000)` : `color-mix(in srgb, ${c.value} 70%, transparent)`,
            }}
          />
        );
      })}
    </div>
  );
}
