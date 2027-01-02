"use client";
// gauge-chart.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useState } from "react";
import { color as tokens, toneOf, toneText, type Favorable } from "./core/color";
import { localizedIssue, isNum, type Issue } from "./core/data";
import { formatDelta, formatValue, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, type FrameProps } from "./core/frame";
import { arcPath } from "./core/path";
import { useWords } from "./core/words";

export interface GaugeChartProps extends FrameProps {
  /** Reports index 0 and the caption, if set. A gauge takes a value and has no row. */
  onSelect?: FrameProps["onSelect"];
  /** The current value. */
  value: number | null;
  /** Start of the scale. Default 0. */
  min?: number;
  /** End of the scale. Default 100, or 1 for percent formats. */
  max?: number;
  /** Optional target, drawn as a tick on the arc and compared in the caption. */
  target?: number;
  /** What the number is, shown under it, e.g. "of quarterly quota". */
  caption?: string;
  /** Number format: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Which direction is good, for colouring the gap to target. Default "up". */
  favorable?: Favorable;
}

/**
 * One number on a half-circle scale, with an optional target. Use it for progress toward a fixed limit
 * (quota, budget used, capacity). For trends or several numbers, use KPI tiles or bars.
 */
export function GaugeChart({ value, min = 0, max: maxProp, target, caption, format: formatIn, favorable = "up", height: hProp, ...frame }: GaugeChartProps) {
  const onSelect = frame.onSelect;
  const select = onSelect ? () => onSelect({ index: 0, label: caption }) : undefined;
  const custom = typeof frame.renderTooltip === "function";
  const [active, setActive] = useState(false);
  const format = useFormat(formatIn);
  const L = useWords(frame.words);
  const isPct = format === "percent" || (typeof format === "object" && format !== null && "kind" in format && format.kind === "percent");
  const max = maxProp ?? (isPct ? 1 : 100);
  const issues: Issue[] = [];
  if (!isNum(value)) issues.push({ level: "error", message: "No value to display." });
  else if (max <= min) issues.push({ level: "error", message: "max must be greater than min." });
  else if (value < min || value > max) issues.push({ level: "note", ...localizedIssue(
    `The value ${formatValue(value, format)} is outside the scale and is drawn at the end.`,
    `La valeur ${formatValue(value, format)} est hors de l’échelle et apparaît à son extrémité.`,
    `Der Wert ${formatValue(value, format)} liegt außerhalb der Skala und erscheint an ihrem Ende.`,
  ) });
  if (isNum(target) && max > min && (target < min || target > max)) issues.push({ level: "note", ...localizedIssue(
    `The target ${formatValue(target, format)} is outside the scale and is marked at the end.`,
    `L’objectif ${formatValue(target, format)} est hors de l’échelle et apparaît à son extrémité.`,
    `Das Ziel ${formatValue(target, format)} liegt außerhalb der Skala und ist an ihrem Ende markiert.`,
  ) });
  const height = hProp ?? 210;
  const share = isNum(value) && max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const gap = isNum(value) && isNum(target) ? value - target : null;
  const tone = gap === null ? "neutral" : toneOf(gap, favorable);
  const table = {
    columns: [
      { key: "k", label: "Measure" },
      { key: "v", label: L.value, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) },
    ],
    rows: [{ k: L.value, v: value }, { k: L.min, v: min }, { k: L.max, v: max }, ...(isNum(target) ? [{ k: L.target, v: target }] : [])],
  };
  const summary = `Gauge: ${formatValue(value, format)} on a scale from ${formatValue(min, format)} to ${formatValue(max, format)}${isNum(target) ? `, target ${formatValue(target, format)}` : ""}.`;
  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary}>
      {({ width }) => {
        const r = Math.max(40, Math.min(width / 2 - 12, height - 50));
        const inner = r * 0.74;
        const cx = width / 2;
        const cy = r + 10;
        const a = (s: number) => -Math.PI / 2 + s * Math.PI;
        const tShare = isNum(target) && max > min ? Math.max(0, Math.min(1, (target - min) / (max - min))) : null;
        const tick = (s: number, r0: number, r1: number) => {
          const ang = a(s);
          return { x1: cx + r0 * Math.sin(ang), y1: cy - r0 * Math.cos(ang), x2: cx + r1 * Math.sin(ang), y2: cy - r1 * Math.cos(ang) };
        };
        return (
          <>
          <svg width={width} height={height} role="img" aria-label={summary}
            tabIndex={custom || select ? 0 : undefined}
            data-selectable={select ? "" : undefined}
            onClick={select}
            onFocus={custom ? () => setActive(true) : undefined}
            onBlur={custom ? (e) => {
              if (!e.relatedTarget?.matches("[data-clui-image-export]")) setActive(false);
            } : undefined}
            onPointerEnter={custom ? () => setActive(true) : undefined}
            onPointerLeave={custom ? () => setActive(false) : undefined}
            onPointerDown={custom ? () => setActive(true) : undefined}
            onKeyDown={custom || select ? (e) => {
              if (select && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                select();
              } else if (e.key === "Escape") setActive(false);
              else if (custom && (e.key.startsWith("Arrow") || e.key === "Home" || e.key === "End")) {
                e.preventDefault();
                setActive(true);
              }
            } : undefined}
          >
            <path d={arcPath(cx, cy, inner, r, a(0), a(1))} style={{ fill: "var(--clui-grid)" }} />
            {share > 0 && <path d={arcPath(cx, cy, inner, r, a(0), a(share))} style={{ fill: tokens.series(0) }} />}
            {tShare !== null && <line {...tick(tShare, inner - 6, r + 6)} style={{ stroke: "var(--clui-ink)" }} strokeWidth={2} strokeLinecap="round" />}
            <text x={cx} y={cy - 6} textAnchor="middle" className="clui-kpi-value" style={{ fontSize: Math.max(22, Math.min(40, r * 0.36)), fontWeight: 600, fill: "var(--clui-ink)" }}>
              {formatValue(value, format)}
            </text>
            {caption && (
              <text x={cx} y={cy + 14} textAnchor="middle" className="clui-label" style={{ fill: "var(--clui-ink-2)" }}>
                {caption}
              </text>
            )}
            <text x={cx - (r + inner) / 2} y={cy + 16} textAnchor="middle" className="clui-tick">
              {tickFormatter(format, [min, max])(min)}
            </text>
            <text x={cx + (r + inner) / 2} y={cy + 16} textAnchor="middle" className="clui-tick">
              {tickFormatter(format, [min, max])(max)}
            </text>
            {isNum(target) && (
              <text x={cx} y={cy + 34} textAnchor="middle" className="clui-label" style={{ fill: toneText(tone), fontWeight: 500 }}>
                {gap === null ? "" : gap === 0 ? "On target" : `${formatDelta(Math.abs(gap), format).replace(/^[+−-]/, "")} ${gap > 0 ? "above" : "below"} target of ${formatValue(target, format)}`}
              </text>
            )}
          </svg>
          {custom && active && (
            <ChartTooltip x={cx} y={r / 2} width={width} height={height} data={{
              title: caption,
              rows: table.rows.map((r) => ({ label: r.k, value: formatValue(r.v, format, { context: "tooltip" }) })),
            }} />
          )}
          </>
        );
      }}
    </ChartFrame>
  );
}
