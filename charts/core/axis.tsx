// core/axis.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com
"use client";

import type { ReactNode, SVGProps } from "react";
import { textWidth, thinLabels, truncate } from "./text";

export const AXIS_FONT = 11;
export const LABEL_FONT = 11;

/** Width needed for a column of y-axis labels. */
export function axisWidth(labels: string[], fontSize = AXIS_FONT, pad = 8) {
  return Math.ceil(Math.max(0, ...labels.map((l) => textWidth(l, fontSize)))) + pad;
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
 * Category or date labels along the bottom. Labels are thinned so they never overlap; hidden labels stay
 * available in the tooltip and the table.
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
}: {
  positions: number[];
  labels: string[];
  y: number;
  maxLabelWidth?: number;
  /** Align first/last label to the plot edges so they don't overflow. */
  anchorEnds?: boolean;
  x0?: number;
  x1?: number;
  ticks?: boolean;
  tickTop?: number;
}) {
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
  if (x1 <= x0) return null;
  return (
    <g aria-hidden>
      <rect
        x={x0}
        y={top}
        width={x1 - x0}
        height={bottom - top}
        style={{ fill: kind === "forecast" ? "var(--clui-forecast-bg)" : "var(--clui-partial-bg)" }}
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
