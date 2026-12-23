import { RiCloseLine } from "@remixicon/react";
import { TextLayer, type RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { Annotation, AnnotationRect } from "../../db/schema";
import type { PDFDocument } from "../../lib/pdf";
import { connectorLane, connectorPath, fromFraction, inRect, toFraction, type Box } from "../../lib/reader-geometry";
import { cn } from "../../lib/util";
import { AnnotationCard } from "./AnnotationCard";
import { rgbOf, Swatches } from "./Swatches";

export const CARD_W = 224;
/** Rail column width and page↔rail gap in the full layout. */
export const RAIL_W = 292;
export const RAIL_GAP = 48;

interface Props {
  doc: PDFDocument;
  pageNumber: number;
  /** CSS size of the page at the current zoom. */
  width: number;
  height: number;
  /** False for off-screen pages: only a placeholder of the right size is drawn. */
  render: boolean;
  layout: "compact" | "full";
  annotations: Annotation[];
  focusedId: string | null;
  showAnnotations: boolean;
  areaMode: boolean;
  /** Current swatch colour: tints the selection and the area draft. */
  color: string;
  onSize: (page: number, size: { w: number; h: number }) => void;
  onFocus: (id: string | null) => void;
  onRecolor: (id: string, color: string) => void;
  onDelete: (id: string) => void;
  onArea: (page: number, rect: AnnotationRect, image: string) => void;
}

const px = (r: AnnotationRect, w: number, h: number) => fromFraction(r, w, h);

export function PdfPage({ doc, pageNumber, width, height, render, layout, annotations, focusedId, showAnnotations, areaMode, color, onSize, onFocus, onRecolor, onDelete, onArea }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [draft, setDraft] = useState<Box | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    if (!render) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    let layer: TextLayer | undefined;
    (async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled || !canvas.current || !text.current) return;
      const base = page.getViewport({ scale: 1 });
      onSize(pageNumber, { w: base.width, h: base.height });
      const s = width / base.width;
      setScale(s);
      const dpr = window.devicePixelRatio || 1;
      const c = canvas.current;
      c.width = Math.ceil(width * dpr);
      c.height = Math.ceil(base.height * s * dpr);
      task = page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: page.getViewport({ scale: s * dpr }) });
      text.current.replaceChildren();
      layer = new TextLayer({ textContentSource: page.streamTextContent(), container: text.current, viewport: page.getViewport({ scale: s }) });
      await Promise.all([task.promise, layer.render()]).catch(() => {});
    })();
    return () => {
      cancelled = true;
      task?.cancel();
      layer?.cancel();
    };
    // onSize is stable enough; re-rendering on its identity would redraw every page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, pageNumber, width, render]);

  const local = (e: ReactPointerEvent) => {
    const r = surface.current!.getBoundingClientRect();
    return { x: Math.min(width, Math.max(0, e.clientX - r.left)), y: Math.min(height, Math.max(0, e.clientY - r.top)) };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !(areaMode || e.altKey)) return;
    e.preventDefault();
    dragStart.current = local(e);
    dragged.current = false;
    surface.current!.setPointerCapture(e.pointerId);
    setDraft({ left: dragStart.current.x, top: dragStart.current.y, width: 0, height: 0 });
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    const p = local(e);
    const s = dragStart.current;
    dragged.current = true;
    setDraft({ left: Math.min(s.x, p.x), top: Math.min(s.y, p.y), width: Math.abs(p.x - s.x), height: Math.abs(p.y - s.y) });
  };
  const onPointerUp = () => {
    if (!dragStart.current) return;
    dragStart.current = null;
    const box = draft;
    setDraft(null);
    if (!box || box.width < 4 || box.height < 4) return;
    const frac = toFraction(box, width, height);
    onArea(pageNumber, frac, cropPng(canvas.current, frac));
  };

  /** Clicking a highlight focuses it; clicking bare page clears the focus. */
  const onClick = (e: React.MouseEvent) => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    const r = surface.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const hit = showAnnotations ? annotations.find((a) => a.position.rects.some((q) => inRect(q, x, y))) : undefined;
    onFocus(hit?.id ?? null);
  };

  const full = layout === "full";
  const focused = annotations.find((a) => a.id === focusedId);
  const bbox = (a: Annotation) => px(a.position.bounding, width, height);
  const anchorY = (a: Annotation) => {
    const b = bbox(a);
    return b.top + b.height / 2;
  };
  const cardLeft = width + RAIL_GAP - 14;

  return (
    <section
      data-reader-page-row={pageNumber}
      data-annotation-layout={layout}
      className={cn("relative isolate grid items-start justify-center", full ? "grid-cols-[292px_min-content_292px] gap-12" : "grid-cols-[min-content]")}
      style={{ height, marginBottom: 18 }}
    >
      {full && <div className="relative z-[6] min-w-0" />}
      <div className="relative z-[2] flex min-w-0 flex-col items-center">
        <div className="relative" style={{ width, height }}>
          <div
            ref={surface}
            data-reader-page={pageNumber}
            data-area-mode={areaMode}
            className={cn("reader-page relative overflow-hidden bg-bg select-text", areaMode && "cursor-crosshair")}
            style={{ width, height, "--annotation-color": color, "--annotation-rgb": rgbOf(color), "--scale-factor": scale, "--total-scale-factor": scale, "--scale-round-x": "1px", "--scale-round-y": "1px" } as CSSProperties}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={onClick}
          >
            {render ? (
              <>
                <canvas ref={canvas} className="relative z-[1] block" style={{ width, height }} />
                <div ref={text} className="textLayer" />
                <div className={cn("reader-hl-layer pointer-events-none absolute inset-0 z-[2]", !showAnnotations && "hidden")}>
                  {annotations.map((a) =>
                    a.position.rects.map((r, i) => {
                      const area = a.type === "area";
                      const isFocused = a.id === focusedId;
                      const rgb = rgbOf(a.color);
                      return (
                        <div
                          key={a.id + i}
                          className={cn("reader-highlight t12 absolute", area && "border")}
                          style={{
                            left: `${r.x * 100}%`,
                            top: `${r.y * 100}%`,
                            width: `${r.w * 100}%`,
                            height: `${r.h * 100}%`,
                            background: `rgba(${rgb}, ${isFocused ? 0.34 : area ? 0.18 : 0.3})`,
                            borderColor: area ? `rgba(${rgb}, .72)` : undefined,
                            boxShadow: isFocused ? `inset 0 0 0 1px rgba(${rgb}, .2), 0 0 0 2px rgba(${rgb}, .46)` : undefined,
                            mixBlendMode: isFocused || area ? "normal" : undefined,
                          }}
                        />
                      );
                    }),
                  )}
                </div>
              </>
            ) : (
              <div className="h-full w-full bg-bg" aria-hidden />
            )}
            {draft && (
              <div
                className="pointer-events-none absolute z-[6] border"
                style={{ left: draft.left, top: draft.top, width: draft.width, height: draft.height, borderColor: color, background: `rgba(${rgbOf(color)}, .16)` }}
              />
            )}
          </div>
          {focused && showAnnotations && (
            <PopupToolbar annotation={focused} rect={px(focused.position.rects[0], width, height)} pageWidth={width} onRecolor={onRecolor} onDelete={onDelete} />
          )}
          {!full && focused && showAnnotations && (
            <AnnotationCard
              annotation={focused}
              focused
              compact
              onFocus={() => onFocus(focused.id)}
              style={{ left: Math.min(width - CARD_W, Math.max(0, bbox(focused).left + bbox(focused).width / 2 - CARD_W / 2)), top: bbox(focused).top + bbox(focused).height + 8 }}
            />
          )}
        </div>
        {full && showAnnotations && annotations.length > 0 && (
          <svg className="pointer-events-none absolute top-0 left-0 z-[5] overflow-visible" width={width} height={height} aria-hidden>
            {annotations.map((a, i) => {
              const b = bbox(a);
              const y = anchorY(a);
              const isFocused = a.id === focusedId;
              return (
                <g key={a.id}>
                  <path d={connectorPath(b.left + b.width, y, connectorLane(width, cardLeft, i), cardLeft, y + 17)} fill="none" stroke={a.color} strokeWidth={isFocused ? 1.75 : 1.25} opacity={isFocused ? 1 : 0.72} vectorEffect="non-scaling-stroke" />
                  <circle cx={b.left + b.width} cy={y} r={3} fill={a.color} opacity={isFocused ? 1 : 0.82} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
      {full && (
        <div className="pointer-events-none relative z-[6] min-w-0" data-side="right">
          {showAnnotations &&
            annotations.map((a) => (
              <AnnotationCard key={a.id} annotation={a} focused={a.id === focusedId} onFocus={() => onFocus(a.id)} style={{ left: -14, top: anchorY(a) - 28, pointerEvents: "auto" }} />
            ))}
        </div>
      )}
    </section>
  );
}

/** Swatches to recolour + Delete annotation, floating above the first rect of the focused highlight. */
function PopupToolbar({ annotation, rect, pageWidth, onRecolor, onDelete }: { annotation: Annotation; rect: Box; pageWidth: number; onRecolor: (id: string, c: string) => void; onDelete: (id: string) => void }) {
  return (
    <div
      className="absolute z-[8] flex -translate-y-full items-center overflow-hidden rounded-pill border border-black/30 bg-white/95 shadow-[0_8px_24px_rgba(0,0,0,.14)]"
      style={{ left: Math.max(0, Math.min(rect.left + rect.width, pageWidth - 220)), top: rect.top }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <Swatches value={annotation.color} onChange={(c) => onRecolor(annotation.id, c)} />
      <button type="button" title="Delete annotation" onClick={() => onDelete(annotation.id)} className="flex h-[34px] w-[34px] items-center justify-center border-l border-black/15 text-black/60 hover:bg-black/5 hover:text-black/90">
        <RiCloseLine className="h-4 w-4" />
      </button>
    </div>
  );
}

/** PNG data URL of a fraction-rect region of the rendered page canvas. */
function cropPng(c: HTMLCanvasElement | null, r: AnnotationRect) {
  if (!c || !c.width) return "";
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(r.w * c.width));
  out.height = Math.max(1, Math.round(r.h * c.height));
  out.getContext("2d")!.drawImage(c, r.x * c.width, r.y * c.height, r.w * c.width, r.h * c.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
