"use client";
// core/brush.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

/**
 * Range brush: a small overview of the whole series under the plot, with a window that can be dragged, resized from
 * its two handles, or moved with the keyboard. The plot above shows only the rows inside the window.
 * Indices are inclusive and refer to the full, sorted data.
 */

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { linePath, reduceToPixels, type MaybePoint } from "./path";
import { linearScale, nearestIndex, valueDomain } from "./scale";
import { useWords } from "./words";

export type BrushRange = readonly [start: number, end: number];

/** Window state for `n` rows. Starts on the full range and is clamped when the data shrinks. */
export function useBrushRange(n: number, enabled: boolean, onChange?: (r: BrushRange) => void) {
  const [range, setRangeState] = useState<BrushRange | null>(null);
  const last = Math.max(0, n - 1);
  const clamped: BrushRange | null =
    !enabled || !range || n < 3 ? null : [Math.min(range[0], last - 1), Math.min(Math.max(range[1], 1), last)];
  const full = !clamped || (clamped[0] === 0 && clamped[1] === last);
  const setRange = (r: BrushRange | null) => {
    setRangeState(r);
    onChange?.(r ?? [0, last]);
  };
  return { range: full ? ([0, last] as BrushRange) : clamped!, zoomed: !full, setRange };
}

function zoomRange(range: BrushRange, count: number, anchor: number, factor: number): BrushRange | null {
  const size = range[1] - range[0] + 1;
  const length = Math.max(2, Math.min(count, factor < 1 ? Math.floor(size * factor) : Math.ceil(size * factor)));
  if (length === count) return null;
  if (length === size) return range;
  const start = Math.max(0, Math.min(count - length, Math.round(range[0] + anchor * (size - length))));
  return [start, start + length - 1];
}

export function usePlotZoom(
  enabled: boolean, points: number[], left: number, right: number, range: BrushRange,
  count: number, onChange: ((range: BrushRange | null) => void) | undefined,
) {
  const target = useRef<SVGRectElement>(null);
  const drag = useRef<{ id: number; start: number } | null>(null);
  const pinch = useRef<{ distance: number; anchor: number; ratio: number } | null>(null);
  const [selection, setSelection] = useState<BrushRange | null>(null);
  const clampX = (x: number) => Math.min(right, Math.max(left, x));
  const relative = (x: number) => (clampX(x) - left) / Math.max(1, right - left);
  const change = (next: BrushRange | null) => {
    if (next === range || (next?.[0] === range[0] && next?.[1] === range[1])) return false;
    if (!next && range[0] === 0 && range[1] === count - 1) return false;
    onChange?.(next);
    return true;
  };
  const zoom = (anchor: number, ratio: number) => change(zoomRange(range, count, anchor, ratio));
  const input = useRef<{
    wheel: (e: WheelEvent) => void;
    touchStart: (e: TouchEvent) => void;
    touchMove: (e: TouchEvent) => void;
    touchEnd: (e: TouchEvent) => void;
  } | null>(null);
  useEffect(() => {
    const rect = () => target.current?.ownerSVGElement?.getBoundingClientRect();
    const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    input.current = {
      wheel: (e) => {
        if (!e.ctrlKey || !e.deltaY) return;
        const bounds = rect();
        if (!bounds) return;
        if (e.cancelable) e.preventDefault();
        zoom(relative(e.clientX - bounds.left), e.deltaY < 0 ? 0.8 : 1.25);
      },
      touchStart: (e) => {
        const bounds = rect();
        if (e.targetTouches.length !== 2 || !bounds) return;
        if (e.cancelable) e.preventDefault();
        const [a, b] = Array.from(e.targetTouches);
        pinch.current = {
          distance: Math.max(1, distance(a, b)),
          anchor: relative((a.clientX + b.clientX) / 2 - bounds.left),
          ratio: 1,
        };
      },
      touchMove: (e) => {
        const current = pinch.current;
        if (!current || e.targetTouches.length !== 2) return;
        if (e.cancelable) e.preventDefault();
        const [a, b] = Array.from(e.targetTouches);
        current.ratio = current.distance / Math.max(1, distance(a, b));
      },
      touchEnd: (e) => {
        const current = pinch.current;
        if (!current || e.targetTouches.length >= 2) return;
        pinch.current = null;
        if (e.type !== "touchcancel" && Math.abs(1 - current.ratio) >= 0.08) zoom(current.anchor, current.ratio);
      },
    };
  });
  const wheelOn = enabled && count >= 3;
  useEffect(() => {
    const node = target.current;
    if (!wheelOn || !node) return;
    const handleWheel = (e: WheelEvent) => input.current?.wheel(e);
    const start = (e: TouchEvent) => input.current?.touchStart(e);
    const move = (e: TouchEvent) => input.current?.touchMove(e);
    const end = (e: TouchEvent) => input.current?.touchEnd(e);
    node.addEventListener("wheel", handleWheel, { passive: false });
    // Cancel browser handling only when two fingers are on this plot. One-finger swipes scroll normally.
    node.addEventListener("touchstart", start, { passive: false });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", end);
    node.addEventListener("touchcancel", end);
    return () => {
      pinch.current = null;
      node.removeEventListener("wheel", handleWheel);
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", end);
      node.removeEventListener("touchcancel", end);
    };
  }, [wheelOn]);

  const offset = (e: PointerEvent<SVGRectElement>) => e.clientX - (e.currentTarget.ownerSVGElement?.getBoundingClientRect().left ?? 0);
  const pointerDown = (e: PointerEvent<SVGRectElement>) => {
    if (!wheelOn || e.pointerType === "touch") return false;
    if (e.button !== 0) return false;
    drag.current = { id: e.pointerId, start: clampX(offset(e)) };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    return false;
  };
  const pointerMove = (e: PointerEvent<SVGRectElement>) => {
    if (drag.current?.id !== e.pointerId) return false;
    const end = clampX(offset(e));
    const { start } = drag.current;
    if (Math.abs(end - start) < 6) {
      setSelection(null);
      return false;
    }
    setSelection([Math.min(start, end), Math.max(start, end)]);
    return true;
  };
  const finish = (e: PointerEvent<SVGRectElement>, cancelled = false) => {
    if (drag.current?.id !== e.pointerId) return;
    const start = drag.current.start;
    const end = clampX(offset(e));
    drag.current = null;
    setSelection(null);
    if (cancelled || Math.abs(end - start) < 6) return;
    const a = nearestIndex(points, Math.min(start, end)) + range[0];
    const b = nearestIndex(points, Math.max(start, end)) + range[0];
    if (a !== b) change([a, b]);
  };
  return { target, selection, enabled: wheelOn, pointerDown, pointerMove, finish, keyboard: (inward: boolean, active: number | null) =>
    zoom(active === null ? 0.5 : relative(points[active]), inward ? 0.65 : 1.55) };
}

/** Range buttons for time series: a trailing window ("3M" = last three months), year to date, or everything. */
export type RangePreset = "1W" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "2Y" | "3Y" | "5Y" | "All";

export const DEFAULT_PRESETS: RangePreset[] = ["1M", "3M", "6M", "YTD", "1Y", "All"];

const DAY_MS = 86_400_000;

/**
 * The window a preset selects in sorted timestamps: from the first row on or after (last date − span) to the last row.
 * null when the preset doesn't fit the data (needs at least 2 rows inside and fewer than all rows, except "All").
 */
export function presetRange(times: number[], preset: RangePreset): BrushRange | null {
  const n = times.length;
  if (n < 3) return null;
  const last = n - 1;
  if (preset === "All") return [0, last];
  const end = times[last];
  let from: number;
  if (preset === "YTD") from = Date.UTC(new Date(end).getUTCFullYear(), 0, 1);
  else {
    const d = new Date(end);
    const m = /^(\d+)([WMY])$/.exec(preset);
    if (!m) return null;
    const k = Number(m[1]);
    if (m[2] === "W") from = end - k * 7 * DAY_MS;
    else if (m[2] === "M") from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, d.getUTCDate());
    else from = Date.UTC(d.getUTCFullYear() - k, d.getUTCMonth(), d.getUTCDate());
  }
  // first row strictly after the cut, so "1M" of daily data doesn't include the same day a month ago
  let start = times.findIndex((t) => t > from);
  if (start < 0) return null;
  start = Math.min(start, last - 1);
  if (start === 0) return null; // the preset covers everything: "All" does the same
  return [start, last];
}

const H = 40;
const MIN_SPAN = 1; // at least two points in the window

export function Brush({
  n,
  times,
  values,
  left,
  right,
  range,
  onChange,
  xLabel,
}: {
  n: number;
  /** Full-data timestamps when x is time, so the overview is spaced like the plot. */
  times: number[] | null;
  /** One value per row for the overview line (the first visible series, or the stack total). */
  values: (number | null)[];
  left: number;
  right: number;
  range: BrushRange;
  onChange: (r: BrushRange | null) => void;
  xLabel: (i: number) => string;
}) {
  const L = useWords();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: "start" | "end" | "move"; at: number; range: BrushRange } | null>(null);
  const [dragging, setDragging] = useState(false);
  const last = n - 1;

  const xs: number[] = (() => {
    if (times && times.length > 1 && times[last] !== times[0]) {
      const sx = linearScale([times[0], times[last]], [left, right]);
      return times.map((t) => sx(t));
    }
    return Array.from({ length: n }, (_, i) => left + (i * (right - left)) / Math.max(1, last));
  })();

  const nums = values.filter((v): v is number => v !== null);
  const { domain } = valueDomain(nums.length ? nums : [0, 1], { includeZero: false, ticks: 2 });
  const y = linearScale(domain, [H - 6, 6]);
  const pts: MaybePoint[] = values.map((v, i) => (v === null ? null : [xs[i], y(v)]));

  const [a, b] = range;
  const x0 = xs[a] ?? left;
  const x1 = xs[b] ?? right;

  const indexAt = (clientX: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    return nearestIndex(xs, clientX - (rect?.left ?? 0));
  };
  const commit = (s: number, e: number) => {
    const start = Math.max(0, Math.min(s, last - MIN_SPAN));
    const end = Math.min(last, Math.max(e, start + MIN_SPAN));
    if (start === 0 && end === last) onChange(null);
    else if (start !== a || end !== b) onChange([start, end]);
  };

  const begin = (e: PointerEvent<SVGElement>) => {
    const mode = (e.currentTarget as SVGElement).dataset.mode as "start" | "end" | "move";
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { mode, at: indexAt(e.clientX), range };
    setDragging(true);
  };
  const move = (e: PointerEvent<SVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const i = indexAt(e.clientX);
    const [s, t] = d.range;
    if (d.mode === "start") commit(Math.min(i, t - MIN_SPAN), t);
    else if (d.mode === "end") commit(s, Math.max(i, s + MIN_SPAN));
    else {
      const span = t - s;
      const shift = Math.max(-s, Math.min(last - t, i - d.at));
      commit(s + shift, s + shift + span);
    }
  };
  const end = () => {
    drag.current = null;
    setDragging(false);
  };
  // a click on the track outside the window centres the window there
  const jump = (e: PointerEvent<SVGRectElement>) => {
    const i = indexAt(e.clientX);
    const span = b - a;
    const s = Math.max(0, Math.min(last - span, i - Math.round(span / 2)));
    commit(s, s + span);
  };

  const keys = (which: "start" | "end") => (e: KeyboardEvent) => {
    const step = e.shiftKey ? Math.max(1, Math.round(n / 10)) : 1;
    let s = a;
    let t = b;
    const isStart = which === "start";
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      if (isStart) s -= step;
      else t -= step;
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      if (isStart) s += step;
      else t += step;
    } else if (e.key === "Home") {
      if (isStart) s = 0;
      else t = s + MIN_SPAN;
    } else if (e.key === "End") {
      if (isStart) s = t - MIN_SPAN;
      else t = last;
    } else if (e.key === "Escape") {
      onChange(null);
      e.preventDefault();
      return;
    } else return;
    e.preventDefault();
    if (which === "start") commit(Math.min(s, b - MIN_SPAN), b);
    else commit(a, Math.max(t, a + MIN_SPAN));
  };

  useEffect(() => end, []);

  const handle = (which: "start" | "end", x: number) => (
    <g
      className="clui-brush-handle"
      role="slider"
      tabIndex={0}
      aria-label={which === "start" ? L.rangeStart : L.rangeEnd}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={which === "start" ? a : b}
      aria-valuetext={xLabel(which === "start" ? a : b)}
      onKeyDown={keys(which)}
      data-mode={which}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <rect x={x - 8} y={0} width={16} height={H} fill="transparent" />
      <rect x={x - 3} y={H / 2 - 9} width={6} height={18} rx={2} className="clui-brush-grip" />
    </g>
  );

  return (
    <svg
      ref={svgRef}
      className="clui-brush"
      data-dragging={dragging || undefined}
      width={right + 10}
      height={H}
      role="group"
      aria-label={`${L.range}: ${xLabel(a)} – ${xLabel(b)}`}
      onDoubleClick={() => onChange(null)}
    >
      <rect x={left} y={0.5} width={Math.max(0, right - left)} height={H - 1} rx={4} className="clui-brush-track" onPointerDown={jump} />
      <path d={linePath(reduceToPixels(pts, right - left), "linear")} className="clui-brush-line" fill="none" pointerEvents="none" />
      <rect x={left} y={0.5} width={Math.max(0, x0 - left)} height={H - 1} className="clui-brush-mask" pointerEvents="none" />
      <rect x={x1} y={0.5} width={Math.max(0, right - x1)} height={H - 1} className="clui-brush-mask" pointerEvents="none" />
      <rect
        x={x0}
        y={0.5}
        width={Math.max(2, x1 - x0)}
        height={H - 1}
        rx={3}
        className="clui-brush-window"
        data-mode="move"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      {handle("start", x0)}
      {handle("end", x1)}
    </svg>
  );
}

/** The brush with its range buttons and reset button, as shown under a plot. */
export function BrushControls({ times, values, left, right, range, zoomed, onChange, xLabel, presets, reset, showReset }: {
  times: number[] | null;
  values: (number | null)[];
  left: number;
  right: number;
  range: BrushRange;
  zoomed: boolean;
  onChange: (r: BrushRange | null) => void;
  xLabel: (i: number) => string;
  presets: { label: string; range: BrushRange }[];
  reset: string;
  showReset: boolean;
}) {
  const L = useWords();
  return (
    <div className="clui-brush-row">
      <Brush n={values.length} times={times} values={values} left={left} right={right} range={range} onChange={onChange} xLabel={xLabel} />
      {presets.length > 0 && (
        <div className="clui-ranges" role="group" aria-label={L.zoomTo}>
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="clui-tool"
              aria-pressed={preset.range[0] === range[0] && preset.range[1] === range[1]}
              onClick={() => onChange(preset.range[0] === 0 ? null : preset.range)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {showReset && (
        <button type="button" className="clui-tool clui-brush-reset" hidden={!zoomed} onClick={() => onChange(null)}>
          {reset}
        </button>
      )}
    </div>
  );
}

/** Range buttons for sorted timestamps: `true` gives the default list. Presets that don't fit the data are left out. */
export function rangeButtons(times: number[] | null, ranges: boolean | RangePreset[] | undefined, all: string) {
  if (!times || !ranges) return [];
  return (ranges === true ? DEFAULT_PRESETS : ranges)
    .map((k) => ({ label: k === "All" ? all : k, range: presetRange(times, k) }))
    .filter((p): p is { label: string; range: BrushRange } => p.range !== null);
}
