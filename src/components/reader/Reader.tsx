import { RiAddCircleFill, RiAsterisk, RiCloseLine, RiFileCopyFill, RiIndeterminateCircleFill, RiMarkPenFill } from "@remixicon/react";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { annotationsOf, createAnnotation, deleteAnnotation, HIGHLIGHT_COLORS, updateAnnotation } from "../../db/annotations";
import { db, type AnnotationRect, type Item } from "../../db/schema";
import { getFile, updateItem } from "../../db/repo";
import { loadPdf, type PDFDocument } from "../../lib/pdf";
import { bounding, lineRects, toFraction, zoomIn, zoomOut } from "../../lib/reader-geometry";
import { clamp, cn } from "../../lib/util";
import { PdfPage } from "./PdfPage";
import { Swatches } from "./Swatches";

const GAP = 18;
const PAD_TOP = 76;
const BUBBLE_H = 36;

interface Selection {
  page: number;
  rects: AnnotationRect[];
  text: string;
  /** Bubble position in viewport content coordinates. */
  left: number;
  top: number;
}

const toolBtn = "t12 flex h-[30px] w-[30px] items-center justify-center rounded-pill text-ink-2 hover:bg-bg hover:text-ink";
const pillBg = "bg-[color-mix(in_srgb,var(--background-color-secondary)_94%,transparent)]";

const storageKey = (id: string) => `notekeeper.reader.${id}`;

/** The PDF reader: virtualised pages, highlights, cards, custom scrollbar and toolbar. */
export function Reader({ item, fileId }: { item: Item; fileId: string }) {
  const shell = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocument | null>(null);
  const [error, setError] = useState(false);
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [zoom, setZoom] = useState(1);
  const [areaMode, setAreaMode] = useState(false);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [color, setColor] = useState<string>(HIGHLIGHT_COLORS[0].value);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [full, setFull] = useState(false);
  const [scroll, setScroll] = useState({ top: 0, height: 1, view: 1 });
  const [resume, setResume] = useState<number | null>(null);
  const annotations = useLiveQuery(() => annotationsOf(item.id), [item.id]) ?? [];

  // Load the document; the first page's size stands in for every page until it renders.
  useEffect(() => {
    let alive = true;
    let d: PDFDocument | undefined;
    (async () => {
      const f = await getFile(fileId);
      if (!f) throw new Error("missing file");
      d = await loadPdf(f.blob);
      if (!alive) return void d.loadingTask.destroy();
      const v = (await d.getPage(1)).getViewport({ scale: 1 });
      setSizes(Array.from({ length: d.numPages }, () => ({ w: v.width, h: v.height })));
      setDoc(d);
      const saved = JSON.parse(localStorage.getItem(storageKey(item.id)) ?? "null") as { scrollTop?: number } | null;
      if (saved?.scrollTop && saved.scrollTop > 0) setResume(saved.scrollTop);
    })().catch(() => setError(true));
    return () => {
      alive = false;
      void d?.loadingTask.destroy();
    };
  }, [fileId, item.id]);

  // Full layout (cards in a right rail) once the reader is wide enough.
  useEffect(() => {
    const el = shell.current!;
    const ro = new ResizeObserver(([e]) => setFull(e.contentRect.width >= 1000));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pageW = (full ? 632 : 760) * zoom;
  const rows = useMemo(() => {
    let y = PAD_TOP;
    return sizes.map((s) => {
      const height = (s.h * pageW) / s.w;
      const row = { top: y, height };
      y += height + GAP;
      return row;
    });
  }, [sizes, pageW]);

  const readScroll = useCallback(() => {
    const v = viewport.current;
    if (v) setScroll({ top: v.scrollTop, height: Math.max(1, v.scrollHeight), view: v.clientHeight });
  }, []);
  useEffect(readScroll, [rows, readScroll]);

  // Persist position + progress (max % scrolled) a moment after scrolling stops.
  const persist = useRef<number | undefined>(undefined);
  useEffect(() => {
    window.clearTimeout(persist.current);
    persist.current = window.setTimeout(() => {
      if (!doc) return;
      localStorage.setItem(storageKey(item.id), JSON.stringify({ scrollTop: scroll.top }));
      const progress = Math.min(100, Math.round(((scroll.top + scroll.view) / scroll.height) * 100));
      if (progress > item.progress) void updateItem(item.id, { progress });
    }, 400);
  }, [scroll, doc, item.id, item.progress]);

  const onSize = useCallback((page: number, size: { w: number; h: number }) => {
    setSizes((prev) => {
      const cur = prev[page - 1];
      if (!cur || (Math.abs(cur.w - size.w) < 0.5 && Math.abs(cur.h - size.h) < 0.5)) return prev;
      const next = prev.slice();
      next[page - 1] = size;
      return next;
    });
  }, []);

  const zoomTo = (z: number) => {
    const v = viewport.current;
    const ratio = z / zoom;
    setZoom(z);
    requestAnimationFrame(() => {
      if (v) v.scrollTop = (v.scrollTop - PAD_TOP) * ratio + PAD_TOP;
    });
  };

  const scrollToAnnotation = useCallback(
    (id: string) => {
      const a = annotations.find((x) => x.id === id);
      const row = a && rows[a.position.page - 1];
      if (!a || !row) return;
      viewport.current?.scrollTo({ top: Math.max(0, row.top + a.position.bounding.y * row.height - scroll.view / 4), behavior: "smooth" });
      setFocusedId(id);
    },
    [annotations, rows, scroll.view],
  );

  // The item panel asks us to show one of its annotations (custom event or #<id> in the hash).
  useEffect(() => {
    const onEvent = (e: Event) => {
      const d = (e as CustomEvent<string | { id: string }>).detail;
      scrollToAnnotation(typeof d === "string" ? d : d?.id);
    };
    const onHash = () => {
      const id = location.hash.replace(/^#(annotation[=:-])?/, "");
      if (annotations.some((a) => a.id === id)) scrollToAnnotation(id);
    };
    window.addEventListener("notekeeper:focus-annotation", onEvent);
    window.addEventListener("hashchange", onHash);
    if (rows.length) onHash();
    return () => {
      window.removeEventListener("notekeeper:focus-annotation", onEvent);
      window.removeEventListener("hashchange", onHash);
    };
  }, [scrollToAnnotation, annotations, rows.length]);

  // ---- text selection → bubble ----
  const readSelection = () => {
    const sel = window.getSelection();
    const v = viewport.current;
    if (!sel || sel.isCollapsed || !sel.rangeCount || !v) return setSelection(null);
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const surface = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-reader-page]");
    if (!surface) return setSelection(null);
    const pageRect = surface.getBoundingClientRect();
    const lines = lineRects(Array.from(range.getClientRects()), pageRect).filter((r) => r.top >= -1 && r.top + r.height <= pageRect.height + 1);
    if (!lines.length) return setSelection(null);
    const vp = v.getBoundingClientRect();
    const cr = range.getBoundingClientRect();
    const a = cr.top - vp.top;
    const b = cr.bottom - vp.top;
    const top = clamp(a > BUBBLE_H + 16 ? v.scrollTop + a - BUBBLE_H - 8 : v.scrollTop + b + 8, v.scrollTop + 12, v.scrollTop + vp.height - BUBBLE_H - 12);
    const margin = Math.min(120, vp.width / 2);
    const left = clamp(v.scrollLeft + cr.left - vp.left + cr.width / 2, v.scrollLeft + margin, v.scrollLeft + vp.width - margin);
    setSelection({ page: Number(surface.dataset.readerPage), rects: lines.map((r) => toFraction(r, pageRect.width, pageRect.height)), text: sel.toString(), left, top });
  };
  useEffect(() => {
    const clear = () => {
      if (window.getSelection()?.isCollapsed) setSelection(null);
    };
    document.addEventListener("selectionchange", clear);
    return () => document.removeEventListener("selectionchange", clear);
  }, []);
  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };
  const highlight = async (c: string) => {
    if (!selection) return;
    setColor(c);
    await createAnnotation({ type: "highlight", item_id: item.id, color: c, content: { text: selection.text }, position: { page: selection.page, rects: selection.rects, bounding: bounding(selection.rects) } });
    clearSelection();
  };
  const onArea = async (page: number, rect: AnnotationRect, image: string) => {
    await createAnnotation({ type: "area", item_id: item.id, color, content: { image }, position: { page, rects: [rect], bounding: rect } });
  };
  const recolor = (id: string, c: string) => {
    setColor(c);
    void updateAnnotation(id, { color: c });
  };
  const remove = async (id: string) => {
    setFocusedId(null);
    await deleteAnnotation(id);
  };

  // ---- custom scrollbar ----
  const thumbTop = (scroll.top / scroll.height) * 100;
  const thumbH = (scroll.view / scroll.height) * 100;
  const markers = annotations.flatMap((a) => {
    const row = rows[a.position.page - 1];
    if (!row) return [];
    return [{ id: a.id, color: a.color, top: (Math.max(0, row.top + a.position.bounding.y * row.height - scroll.view / 4) / scroll.height) * 100 }];
  });
  const drag = useRef<{ y: number; top: number } | null>(null);
  const onThumbDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    drag.current = { y: e.clientY, top: viewport.current!.scrollTop };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onThumbMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || !track.current || !viewport.current) return;
    viewport.current.scrollTop = drag.current.top + ((e.clientY - drag.current.y) / track.current.clientHeight) * scroll.height;
  };
  const onTrackDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!track.current || !viewport.current) return;
    const y = (e.clientY - track.current.getBoundingClientRect().top) / track.current.clientHeight;
    viewport.current.scrollTop = y * scroll.height - scroll.view / 2;
  };

  const first = rows.findIndex((r) => r.top + r.height >= scroll.top - scroll.view);
  const last = rows.findIndex((r) => r.top > scroll.top + scroll.view * 2);
  const renderFrom = Math.max(0, first);
  const renderTo = last === -1 ? rows.length : last;

  return (
    <div ref={shell} className="@container relative h-full w-full overflow-hidden bg-bg text-ink">
      <div
        ref={viewport}
        onScroll={readScroll}
        onMouseUp={() => setTimeout(readSelection, 0)}
        className="relative h-full w-full overflow-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="box-border w-max min-w-full px-11 pt-[76px] pb-[120px] @max-[1039px]:px-5">
          {error && <div className="flex min-h-[320px] items-center justify-center text-ink-2">This document could not be opened.</div>}
          {doc &&
            rows.map((row, i) => (
              <PdfPage
                key={i}
                doc={doc}
                pageNumber={i + 1}
                width={pageW}
                height={row.height}
                render={i >= renderFrom && i < renderTo}
                layout={full ? "full" : "compact"}
                annotations={annotations.filter((a) => a.position.page === i + 1)}
                focusedId={focusedId}
                showAnnotations={showAnnotations}
                areaMode={areaMode}
                color={color}
                onSize={onSize}
                onFocus={setFocusedId}
                onRecolor={recolor}
                onDelete={remove}
                onArea={onArea}
              />
            ))}
        </div>
        {selection && (
          <div
            className="absolute z-30 flex -translate-x-1/2 items-center overflow-hidden rounded-pill border border-line bg-card shadow-[0_12px_30px_rgba(0,0,0,.2)]"
            style={{ left: selection.left, top: selection.top }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <Swatches value={color} onChange={highlight} />
            <button
              type="button"
              title="Copy selection"
              onClick={() => {
                void navigator.clipboard.writeText(selection.text);
                clearSelection();
              }}
              className="t12 flex h-[34px] items-center gap-1.5 px-3 text-[13px] font-semibold text-ink hover:bg-bg-2"
            >
              <RiFileCopyFill className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <aside className="pointer-events-none absolute top-[64px] right-0 bottom-[64px] z-[34] flex w-[28px] justify-end" aria-hidden={!doc}>
        <div ref={track} className="reader-scrollbar-track pointer-events-auto relative h-full w-[28px] cursor-pointer" onPointerDown={onTrackDown}>
          {markers.map((m) => (
            <button
              key={m.id}
              type="button"
              title="Jump to annotation"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => scrollToAnnotation(m.id)}
              className="absolute right-[5.5px] z-[4] h-[5px] w-[5px] -translate-y-1/2 rounded-pill hover:brightness-75"
              style={{ top: `${m.top}%`, background: m.color }}
            />
          ))}
          <div
            onPointerDown={onThumbDown}
            onPointerMove={onThumbMove}
            onPointerUp={() => (drag.current = null)}
            className="absolute right-1 z-[3] w-2 min-h-[28px] cursor-grab rounded-pill bg-[color-mix(in_srgb,var(--text-color)_34%,transparent)] hover:bg-[color-mix(in_srgb,var(--text-color)_42%,transparent)] active:cursor-grabbing"
            style={{ top: `${thumbTop}%`, height: `${thumbH}%` }}
          />
        </div>
      </aside>

      <div className={cn("absolute right-8 bottom-[18px] z-40 flex items-center gap-1 rounded-pill p-[3px]", pillBg)}>
        <button type="button" title="Area highlight" aria-pressed={areaMode} onClick={() => setAreaMode((v) => !v)} className={cn(toolBtn, areaMode && "bg-bg text-ink")}>
          <RiMarkPenFill className="h-4 w-4" />
        </button>
        <button
          type="button"
          title={showAnnotations ? "Hide annotations" : "Show annotations"}
          aria-pressed={showAnnotations}
          onClick={() => setShowAnnotations((v) => !v)}
          className={cn(toolBtn, showAnnotations && "bg-bg text-ink")}
        >
          <RiAsterisk className="h-4 w-4" />
        </button>
        <div className="mx-px h-6 w-px bg-[color-mix(in_srgb,var(--background-color-secondary)_68%,var(--text-color)_32%)] opacity-50" />
        <div className="flex items-center">
          <button type="button" title="Zoom in" onClick={() => zoomTo(zoomIn(zoom))} className={toolBtn}>
            <RiAddCircleFill className="h-[22px] w-[22px]" />
          </button>
          <button type="button" onClick={() => zoomTo(1)} className="t12 h-[30px] min-w-[42px] rounded-pill px-[7px] text-center text-[13px] font-medium text-ink-2 hover:bg-bg hover:text-ink">
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" title="Zoom out" onClick={() => zoomTo(zoomOut(zoom))} className={toolBtn}>
            <RiIndeterminateCircleFill className="h-[22px] w-[22px]" />
          </button>
        </div>
      </div>

      {resume !== null && (
        <div className={cn("absolute bottom-[18px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-pill py-1 pr-[5px] pl-3.5", pillBg)}>
          <button
            type="button"
            className="text-[13px] font-medium text-ink"
            onClick={() => {
              viewport.current?.scrollTo({ top: resume, behavior: "smooth" });
              setResume(null);
            }}
          >
            Continue at {item.progress}%
          </button>
          <button type="button" title="Dismiss" onClick={() => setResume(null)} className="flex h-[26px] w-[26px] items-center justify-center rounded-pill bg-bg">
            <RiCloseLine className="h-[10px] w-[10px] text-ink-2" />
          </button>
        </div>
      )}
    </div>
  );
}

/** For the dev console: `db` is handy when seeding. */
export { db as _db };
