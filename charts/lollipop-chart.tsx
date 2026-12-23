"use client";
// lollipop-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type PointerEvent, type ReactElement } from "react";
import { AXIS_FONT, XGrid } from "./core/axis";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatValue, labelFormatter, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, type FrameProps } from "./core/frame";
import { bandScale, linearScale, valueDomain } from "./core/scale";
import { textWidth, truncate, plural, agree } from "./core/text";
import { useWords } from "./core/words";

export interface LollipopChartProps<T extends object = Row> extends FrameProps<T> {
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the item name. */
  label: string;
  /** Key of the value. */
  value: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Sort rows by value. Default "desc". */
  sort?: "none" | "asc" | "desc";
  /** Item names to draw in colour; the rest are grey. Default: all in colour. */
  highlight?: string | string[];
  /** Draw a reference line at this value, e.g. a target or the average. */
  reference?: { value: number; label: string };
  /** Print the value at the end of each stem. Default true. */
  labels?: boolean;
  /** Older name for `labels`.
   * @aliasFor labels
   */
  showValues?: boolean;
}

type Item = { row: Row; name: string; value: number };

/**
 * A ranked list drawn as thin stems with a dot at the value. Lighter than bars when many items have similar
 * values, so the eye goes to the ends, not the ink.
 */
export function LollipopChart<T extends object = Row>(props: LollipopChartProps<T>): ReactElement;
export function LollipopChart({ data, label, value, format: formatIn, sort = "desc", highlight, reference, labels, showValues: legacyShowValues, height: hProp, ...frame }: LollipopChartProps) {
  const showValues = labels ?? legacyShowValues ?? true;
  const format = useFormat(formatIn);
  const { items, issues } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { items: [] as Item[], issues: [{ level: "error", message: "No data to display." }] as Issue[] };
    let items: Item[] = [];
    let skipped = 0;
    for (const r of data) {
      const n = readNum(r?.[value]);
      if (n.state === "invalid") issues.push({ level: "error", message: `"${r?.[label]}" has a non-numeric value.` });
      else if (n.value === null) skipped++;
      else items.push({ row: r, name: String(r?.[label] ?? ""), value: n.value });
    }
    if (skipped) issues.push({ level: "note", ...localizedIssue(
      `${plural(skipped, "item")} without a value ${agree(skipped, "are")} not drawn.`,
      `Éléments ignorés faute de valeur : ${skipped}.`,
      `Elemente ohne Wert wurden ausgelassen. Anzahl: ${skipped}.`,
    ) });
    if (sort !== "none") items = [...items].sort((a, b) => (sort === "desc" ? b.value - a.value : a.value - b.value));
    return { items, issues };
  }, [data, label, value, sort]);
  const hl = highlight ? new Set(Array.isArray(highlight) ? highlight : [highlight]) : null;
  const height = hProp ?? Math.max(120, items.length * 30 + 30);
  const f = (v: unknown) => formatValue(v as number, format, { context: "table" });
  const table = { columns: [{ key: "name", label }, { key: "value", label: value, align: "right" as const, format: f }], rows: items };
  const summary = `Lollipop chart of ${items.length} items. ${items.map((i) => `${i.name} ${formatValue(i.value, format)}`).join("; ")}.`;
  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary}>
      {({ width }) => <Inner {...{ width, height, items, format, hl, reference, showValues }} />}
    </ChartFrame>
  );
}

function Inner(p: { width: number; height: number; items: Item[]; format?: FormatInput; hl: Set<string> | null; reference?: { value: number; label: string }; showValues: boolean }) {
  const L = useWords();
  const { width, height, items } = p;
  const { active, setActive, keyProps } = useActiveIndex(items.length, { describe: (i) => ({ label: String(items[i].name), row: items[i].row }) });
  const labelW = Math.min(Math.max(...items.map((i) => textWidth(i.name, AXIS_FONT)), 20) + 18, width * 0.32);
  const lf = labelFormatter(p.format, items.map((i) => i.value));
  const valueW = p.showValues ? Math.max(...items.map((i) => textWidth(lf(i.value), AXIS_FONT)), 0) + 10 : 8;
  const top = 4;
  const bottom = height - 22;
  const values = items.map((i) => i.value).concat(p.reference ? [p.reference.value] : []);
  const { domain, ticks } = valueDomain(values, { includeZero: true, ticks: Math.max(3, Math.floor((width - labelW - valueW) / 90)) });
  const ft = tickFormatter(p.format, ticks);
  const sx = linearScale(domain, [labelW, width - valueW]);
  const band = bandScale(items.length, [top, bottom], { paddingInner: 0, paddingOuter: 0 });
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).y + top));
  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Lollipop chart. Use arrow keys to read items." {...keyProps}>
        <XGrid ticks={ticks} x={sx} y0={top} y1={bottom} format={ft} labelY={bottom + 16} />
        {p.reference && (
          <g aria-hidden>
            <line x1={sx(p.reference.value)} x2={sx(p.reference.value)} y1={top} y2={bottom} style={{ stroke: "var(--clui-ink-2)" }} strokeDasharray="3 3" />
            <text x={sx(p.reference.value) + 4} y={top + 9} className="clui-label" style={{ fill: "var(--clui-ink-2)" }}>
              {p.reference.label}
            </text>
          </g>
        )}
        {items.map((it, i) => {
          const cy = band(i) + band.bandwidth / 2;
          const on = !p.hl || p.hl.has(it.name);
          const fill = on ? tokens.series(0) : tokens.context;
          return (
            <g key={i} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`}>
              <text x={labelW - 10} y={cy} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
                {truncate(it.name, labelW - 10, AXIS_FONT)}
              </text>
              <line x1={sx(0)} x2={sx(it.value)} y1={cy} y2={cy} style={{ stroke: fill }} strokeWidth={2} />
              <circle cx={sx(it.value)} cy={cy} r={5} style={{ fill, stroke: "var(--clui-surface)" }} strokeWidth={2} />
              {p.showValues && (
                <text x={sx(it.value) + (it.value < 0 ? -9 : 9)} y={cy} dy="0.32em" textAnchor={it.value < 0 ? "end" : "start"} className="clui-label">
                  {lf(it.value)}
                </text>
              )}
            </g>
          );
        })}
        <rect x={0} y={top} width={width} height={Math.max(0, bottom - top)} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setActive(null)} />
      </svg>
      {active !== null && items[active] && (
        <ChartTooltip row={items[active].row}
          x={sx(items[active].value)}
          y={band(active) + band.bandwidth / 2}
          width={width}
          height={height}
          data={{
            title: items[active].name,
            rows: [
              { label: L.value, value: formatValue(items[active].value, p.format, { context: "tooltip" }), color: tokens.series(0), shape: "dot", strong: true },
              { label: L.rank, value: `${active + 1} ${L.of} ${items.length}` },
            ],
          }}
        />
      )}
    </>
  );
}
