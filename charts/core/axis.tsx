"use client";
// core/axis.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useId, type ReactNode, type SVGProps } from "react";
import { textWidth, thinLabels, truncate } from "./text";

export const AXIS_FONT = 11;
export const LABEL_FONT = 11;

/** Width needed for a column of y-axis labels. */
export function axisWidth(labels: string[], fontSize = AXIS_FONT, pad = 8) {
  return Math.ceil(Math.max(0, ...labels.map((l) => textWidth(l, fontSize)))) + pad;
}

/** Room above the plot for a value-axis title. */
export const AXIS_TITLE_ROOM = 14;

/** Title of a value axis ("USD", "Visitors"), written level above the axis so it reads without turning your head. */
export function AxisLabel({ text, x = 0, anchor = "start", maxWidth }: { text: string; x?: number; anchor?: "start" | "end"; maxWidth: number }) {
  return (
    <text x={x} y={9} dy="0.32em" textAnchor={anchor} className="clui-tick" data-clui-axis-title aria-hidden>
      {truncate(text, maxWidth, AXIS_FONT)}
    </text>
  );
}

/** Horizontal hairline gridlines with labels on the left. The zero line is drawn stronger. */
export function YGrid({
  ticks,
  y,
  x0,
  x1,
  format,
  labels = true,
}: {
  ticks: number[];
  y: (v: number) => number;
  x0: number;
  x1: number;
  format: (v: number) => string;
  labels?: boolean;
}) {
  return (
    <g className="clui-axis" aria-hidden>
      {ticks.map((t) => {
        const py = Math.round(y(t)) + 0.5;
        return (
          <g key={t}>
            <line
              x1={x0}
              x2={x1}
              y1={py}
              y2={py}
              style={{ stroke: t === 0 ? "var(--clui-axis)" : "var(--clui-grid)" }}
              shapeRendering="crispEdges"
            />
            {labels && (
              <text x={x0 - 8} y={py} dy="0.32em" textAnchor="end" className="clui-tick">
                {format(t)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Vertical hairline gridlines with labels underneath (horizontal bar charts, scatter x axis). */
export function XGrid({
  ticks,
  x,
  y0,
  y1,
  format,
  labels = true,
  labelY,
}: {
  ticks: number[];
  x: (v: number) => number;
  y0: number;
  y1: number;
  format: (v: number) => string;
  labels?: boolean;
  labelY?: number;
}) {
  const positions = ticks.map((t) => x(t));
  const texts = ticks.map((t) => format(t));
  const keep = thinLabels(positions, texts, AXIS_FONT, 8);
  return (
    <g className="clui-axis" aria-hidden>
      {ticks.map((t, i) => {
        const px = Math.round(positions[i]) + 0.5;
        return (
          <g key={t}>
            <line
              x1={px}
              x2={px}
              y1={y0}
              y2={y1}
              style={{ stroke: t === 0 ? "var(--clui-axis)" : "var(--clui-grid)" }}
              shapeRendering="crispEdges"
            />
            {labels && keep[i] && (
              <text x={px} y={labelY ?? y1 + 16} textAnchor="middle" className="clui-tick">
                {texts[i]}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * How category labels along the bottom handle a crowded axis. "auto" (default): keep every label on one line if it
 * fits, else wrap onto two lines, else rotate 45°, and only skip labels as a last resort. "thin" skips labels
 * (the right choice for dates); "wrap" and "rotate" force that layout.
 */
export type LabelMode = "auto" | "thin" | "wrap" | "rotate";

export interface XLabelPlan {
  mode: "plain" | "thin" | "wrap" | "rotate";
  /** Extra height the labels need below the usual one-line row (subtract it from the plot's bottom). */
  extra: number;
  lines?: string[][];
}

const ROTATED_MAX = 96;

/** Split a label into at most two lines that each fit `room`; null when it can't be done without cutting words. */
function wrapTwo(label: string, room: number, force = false): string[] | null {
  if (textWidth(label, AXIS_FONT) <= room) return [label];
  const words = label.split(/(?<=[\s/–-])/);
  let first = "";
  let k = 0;
  while (k < words.length && textWidth((first + words[k]).trimEnd(), AXIS_FONT) <= room) first += words[k++];
  const rest = words.slice(k).join("").trim();
  if (!first.trim()) return force ? [truncate(label, room, AXIS_FONT)] : null;
  if (textWidth(rest, AXIS_FONT) <= room) return [first.trim(), rest];
  return force ? [first.trim(), truncate(rest, room, AXIS_FONT)] : null;
}

/** Break a label at its last space when both halves fit, else null. */
function splitLast(label: string, room: number): string[] | null {
  const at = label.trimEnd().lastIndexOf(" ");
  if (at <= 0) return null;
  const head = label.slice(0, at).trim();
  const tail = label.slice(at + 1).trim();
  return head && tail && textWidth(head, AXIS_FONT) <= room && textWidth(tail, AXIS_FONT) <= room ? [head, tail] : null;
}

/** Decide how to lay out category labels for bands `step` px apart. Call it before placing the plot's bottom. */
export function planXLabels(labels: string[], step: number, mode: LabelMode = "auto"): XLabelPlan {
  const room = Math.max(8, step - 10);
  const plain = labels.every((l) => textWidth(l, AXIS_FONT) <= room);
  if (mode === "thin") return { mode: "thin", extra: 0 };
  if (mode === "auto" && plain) return { mode: "plain", extra: 0 };
  if (mode === "auto" || mode === "wrap") {
    const lines = labels.map((l) => wrapTwo(l, room, mode === "wrap"));
    if (lines.every((l): l is string[] => !!l)) {
      const two = lines.some((l) => l.length > 1);
      // Once some labels take two lines, break the others at their last space too ("Jan" over "’25" on every
      // month), so the axis reads evenly instead of mixing one- and two-line labels.
      const even = two ? labels.map((l, i) => (lines[i].length > 1 ? lines[i] : splitLast(l, room) ?? lines[i])) : lines;
      return { mode: two ? "wrap" : "plain", extra: two ? AXIS_FONT + 2 : 0, lines: even };
    }
  }
  if (step >= AXIS_FONT + 2 || mode === "rotate") {
    const longest = Math.min(ROTATED_MAX, Math.max(0, ...labels.map((l) => textWidth(l, AXIS_FONT))));
    return { mode: "rotate", extra: Math.max(0, Math.ceil(longest * Math.SQRT1_2) - 6) };
  }
  return { mode: "thin", extra: 0 };
}

/**
 * Category or date labels along the bottom. With a `plan` from planXLabels, crowded labels wrap or rotate;
 * otherwise (or in "thin" mode) they are thinned so they never overlap. Hidden labels stay available in the
 * tooltip and the table, and a shortened label keeps its full text as a hover title.
 */
export function XLabels({
  positions,
  labels,
  y,
  maxLabelWidth = 120,
  anchorEnds = false,
  x0,
  x1,
  ticks = false,
  tickTop,
  plan,
}: {
  positions: number[];
  labels: string[];
  y: number;
  plan?: XLabelPlan;
  maxLabelWidth?: number;
  /** Align first/last label to the plot edges so they don't overflow. */
  anchorEnds?: boolean;
  x0?: number;
  x1?: number;
  ticks?: boolean;
  tickTop?: number;
}) {
  if (plan?.mode === "wrap" && plan.lines)
    return (
      <g className="clui-axis" aria-hidden>
        {positions.map((px, i) => (
          <text key={i} x={px} y={y} textAnchor="middle" className="clui-tick">
            {plan.lines![i].map((line, k) => (
              <tspan key={k} x={px} dy={k === 0 ? 0 : AXIS_FONT + 2}>
                {line}
              </tspan>
            ))}
            {plan.lines![i].join(" ") !== labels[i] && <title>{labels[i]}</title>}
          </text>
        ))}
      </g>
    );
  if (plan?.mode === "rotate")
    return (
      <g className="clui-axis" aria-hidden>
        {positions.map((px, i) => {
          const text = truncate(labels[i], ROTATED_MAX, AXIS_FONT);
          const ty = y - 6;
          return (
            <text key={i} x={px + 3} y={ty} textAnchor="end" transform={`rotate(-45 ${px + 3} ${ty})`} className="clui-tick">
              {text}
              {text !== labels[i] && <title>{labels[i]}</title>}
            </text>
          );
        })}
      </g>
    );
  const shown = labels.map((l) => truncate(l, maxLabelWidth, AXIS_FONT));
  const widths = shown.map((l) => textWidth(l, AXIS_FONT));
  // Where a label would overflow the plot edge, anchor it to the edge; thin using the shifted centres.
  const anchors = positions.map((px, i): "start" | "middle" | "end" => {
    if (anchorEnds && x0 !== undefined && px - widths[i] / 2 < x0) return "start";
    if (anchorEnds && x1 !== undefined && px + widths[i] / 2 > x1) return "end";
    return "middle";
  });
  const textX = positions.map((px, i) =>
    anchors[i] === "start" ? Math.max(px - 4, x0 ?? px) : anchors[i] === "end" ? Math.min(px + 4, x1 ?? px) : px,
  );
  const centres = textX.map((tx, i) =>
    anchors[i] === "start" ? tx + widths[i] / 2 : anchors[i] === "end" ? tx - widths[i] / 2 : tx,
  );
  const keep = thinLabels(centres, shown, AXIS_FONT, 12);
  return (
    <g className="clui-axis" aria-hidden>
      {positions.map((px, i) => {
        if (!keep[i]) return null;
        const anchor = anchors[i];
        const tx = textX[i];
        return (
          <g key={i}>
            {ticks && tickTop !== undefined && (
              <line x1={px} x2={px} y1={tickTop} y2={tickTop + 4} style={{ stroke: "var(--clui-axis)" }} />
            )}
            <text x={tx} y={y} textAnchor={anchor} className="clui-tick">
              {shown[i]}
              {shown[i] !== labels[i] && <title>{labels[i]}</title>}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Shaded region marking forecast or partial periods, with a label at the top. */
export function PeriodShade({
  x0,
  x1,
  top,
  bottom,
  label,
  kind = "forecast",
}: {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  label?: string;
  kind?: "forecast" | "partial";
}) {
  const id = useId().replace(/:/g, "");
  if (x1 <= x0) return null;
  return (
    <g aria-hidden>
      {kind === "partial" && (
        <defs>
          <pattern id={`clui-hatch-${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" style={{ stroke: "var(--clui-axis)", strokeWidth: 1, opacity: 0.35 }} />
          </pattern>
        </defs>
      )}
      <rect
        x={x0}
        y={top}
        width={x1 - x0}
        height={bottom - top}
        style={{ fill: kind === "forecast" ? "var(--clui-forecast-bg)" : `url(#clui-hatch-${id})` }}
      />
      <line x1={x0} x2={x0} y1={top} y2={bottom} style={{ stroke: "var(--clui-axis)" }} strokeDasharray="2 3" />
      {label && (
        <text x={x0 + 6} y={top + 12} className="clui-annot">
          {label}
        </text>
      )}
    </g>
  );
}

/** A labelled horizontal reference line (target, average, threshold). */
export function RefLine({
  y,
  x0,
  x1,
  label,
  align = "end",
}: {
  y: number;
  x0: number;
  x1: number;
  label?: ReactNode;
  align?: "start" | "end";
}) {
  return (
    <g aria-hidden>
      <line x1={x0} x2={x1} y1={y} y2={y} style={{ stroke: "var(--clui-ink-2)" }} strokeDasharray="4 3" />
      {label && (
        <text
          x={align === "end" ? x1 : x0}
          y={y - 5}
          textAnchor={align === "end" ? "end" : "start"}
          className="clui-annot clui-halo"
        >
          {label}
        </text>
      )}
    </g>
  );
}

/** A shaded value band (e.g. a target range) across the plot, with an optional label at its top edge. */
export function RefBand({
  y0,
  y1,
  x0,
  x1,
  label,
}: {
  y0: number;
  y1: number;
  x0: number;
  x1: number;
  label?: ReactNode;
}) {
  const top = Math.min(y0, y1);
  const h = Math.abs(y1 - y0);
  return (
    <g aria-hidden>
      <rect x={x0} y={top} width={Math.max(0, x1 - x0)} height={h} style={{ fill: "var(--clui-ink-2)", opacity: 0.08 }} />
      {label && (
        <text x={x1} y={top - 5} textAnchor="end" className="clui-annot clui-halo">
          {label}
        </text>
      )}
    </g>
  );
}

/**
 * An event marker: a vertical line at one x position with a short label at the top ("Price change", "Launch").
 * Labels on the right half of the plot are drawn to the left of the line so they stay inside.
 */
export function EventLine({
  x,
  top,
  bottom,
  label,
  right,
  row = 0,
}: {
  x: number;
  top: number;
  bottom: number;
  label?: ReactNode;
  /** Right edge of the plot, to flip the label. */
  right: number;
  /** Stacking row for labels of events close together. */
  row?: number;
}) {
  const flip = x > right - 90;
  const ty = top + 10 + row * 14;
  return (
    <g aria-hidden className="clui-event">
      <line x1={x} x2={x} y1={top} y2={bottom} style={{ stroke: "var(--clui-ink-2)", opacity: 0.7 }} strokeDasharray="2 3" />
      <circle cx={x} cy={top} r={2.5} style={{ fill: "var(--clui-ink-2)" }} />
      {label && (
        <text x={flip ? x - 5 : x + 5} y={ty} textAnchor={flip ? "end" : "start"} className="clui-annot clui-halo">
          {label}
        </text>
      )}
    </g>
  );
}

/** Label rows for event markers: an event closer than `gap` px to the previous one in a row moves down a row. */
export function eventRows(xs: number[], gap = 110): number[] {
  const ends: number[] = [];
  return xs.map((x) => {
    let r = ends.findIndex((e) => x - e >= gap);
    if (r < 0) r = ends.length;
    ends[r] = x;
    return Math.min(r, 3);
  });
}

/** Text with a surface-coloured halo so it stays readable over marks. */
export function HaloText(props: SVGProps<SVGTextElement>) {
  return <text {...props} className={["clui-halo", props.className].filter(Boolean).join(" ")} />;
}

/**
 * Place end labels for lines without overlap. Returns adjusted y positions (sorted greedy spacing). If the labels
 * would need to move more than `maxShift`, returns null: fall back to the legend instead.
 */
export function placeEndLabels(ys: number[], minGap = 14, top = 0, bottom = Infinity, maxShift = 28): number[] | null {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const placed = order.map((o) => o.y);
  for (let k = 1; k < placed.length; k++) if (placed[k] - placed[k - 1] < minGap) placed[k] = placed[k - 1] + minGap;
  const overflow = placed[placed.length - 1] - bottom;
  if (overflow > 0) for (let k = 0; k < placed.length; k++) placed[k] -= overflow;
  for (let k = 0; k < placed.length; k++) placed[k] = Math.max(top, placed[k]);
  for (let k = 1; k < placed.length; k++) if (placed[k] - placed[k - 1] < minGap) placed[k] = placed[k - 1] + minGap;
  const out = new Array<number>(ys.length);
  let worst = 0;
  order.forEach((o, k) => {
    out[o.i] = placed[k];
    worst = Math.max(worst, Math.abs(placed[k] - o.y));
  });
  return worst > maxShift ? null : out;
}
