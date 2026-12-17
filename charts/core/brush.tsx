"use client";
// core/brush.tsx · ChartslibraryUI 1.10.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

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
