"use client";
// dot-plot.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type PointerEvent, type ReactElement } from "react";
import { AXIS_FONT, XGrid } from "./core/axis";
import { color as tokens, toneOf, toneColor, type Favorable } from "./core/color";
import { localizedIssue, column, type Issue, type Row } from "./core/data";
import { formatDelta, formatValue, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, type FrameProps, type LegendItem } from "./core/frame";
import { bandScale, linearScale, valueDomain } from "./core/scale";
import { textWidth, truncate, plural, agree } from "./core/text";
import { useWords } from "./core/words";

export interface DotPlotProps<T extends object = Row> extends FrameProps<T> {
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the item label. */
  x: string;
  /** Key of the value. */
  value?: string;
  /** Older name for `value`.
   * @aliasFor value
   */
  y: string;
  /** Optional comparison key (prior period, plan). Drawn as a hollow dot joined to the current value. */
  compare?: string;
  /** Name of the current value in the legend, tooltip and table. Default: the key. */
  label?: string;
  /** Text for the compare values in the legend, tooltip and table. */
  compareLabel?: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Sort rows by value. Default "desc"; "none" keeps the data order. */
  sort?: "none" | "asc" | "desc";
  /** Colour the connector by whether the change is favorable. */
  favorable?: Favorable;
  /** Include zero in the axis. Default false: dots encode position, not length. */
  zero?: boolean;
  /** Show the value next to each dot. Default true when up to 15 rows. */
  labels?: boolean;
}

/**
 * Many items on one shared scale, optionally against a comparison. Uses less ink than bars and doesn't need a zero
 * baseline, which makes it the honest choice for rates that sit in a narrow band.
 */
export function DotPlot<T extends object = Row>(props: Omit<DotPlotProps<T>, "y"> & { value: string; y?: string }): ReactElement;
export function DotPlot<T extends object = Row>(props: DotPlotProps<T>): ReactElement;
export function DotPlot({
  data,
  x,
  value,
  y: legacyY,
  compare,
  label,
  compareLabel = "Comparison",
  format: formatIn,
  sort = "desc",
  favorable = "up",
  zero = false,
  labels,
  height: hProp,
  ...frame
}: Omit<DotPlotProps, "y"> & { y?: string }) {
  const y = value ?? legacyY ?? "";
  const format = useFormat(formatIn);
  const L = useWords(frame.words);
  const { rows, issues, cur, cmp } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { rows: [] as Row[], issues: [{ level: "error", message: "No data to display." }] as Issue[], cur: [] as (number | null)[], cmp: [] as (number | null)[] };
    const rows = [...data];
    if (sort !== "none") rows.sort((a, b) => ((sort === "asc" ? 1 : -1) * (((a?.[y] as number) ?? -Infinity) - ((b?.[y] as number) ?? -Infinity))));
    const c1 = column(rows, y);
    const c2 = compare ? column(rows, compare) : null;
    if (c1.invalid || c2?.invalid) issues.push({ level: "error", message: "Some values are not numbers." });
    if (c1.missing) issues.push({ level: "note", ...localizedIssue(
      `${plural(c1.missing, "item")} ${agree(c1.missing, "have")} no value.`,
      `Éléments sans valeur : ${c1.missing}.`,
      `Elemente ohne Wert: ${c1.missing}.`,
    ) });
    return { rows, issues, cur: c1.values, cmp: c2?.values ?? [] };
  }, [data, y, compare, sort]);
  const n = rows.length;
  const height = hProp ?? Math.max(120, n * 30 + 34);
  const legend: LegendItem[] = compare
    ? [
        { key: "cur", label: label ?? y, color: tokens.series(0), shape: "dot" },
        { key: "cmp", label: compareLabel, color: "var(--clui-ink-3)", shape: "ring" },
      ]
    : [];
  const table = {
    columns: [
      { key: "x", label: x },
      { key: "v", label: label ?? y, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) },
      ...(compare
        ? [
            { key: "c", label: compareLabel, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) },
            { key: "d", label: L.change, align: "right" as const, format: (v: unknown) => formatDelta(v as number, format, "table") },
          ]
        : []),
    ],
    rows: rows.map((r, i) => ({ x: r?.[x], v: cur[i], c: cmp[i], d: cur[i] !== null && cmp[i] != null ? cur[i]! - cmp[i]! : null })),
  };
  const summary = `Dot plot of ${label ?? y} for ${n} items${compare ? ` compared with ${compareLabel}` : ""}.`;

  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary} legend={legend}>
      {({ width }) => (
        <DotInner {...{ width, height, rows, x, cur, cmp, format, favorable, zero, compare: !!compare, labels: labels ?? n <= 15, label: label ?? y, compareLabel }} />
      )}
    </ChartFrame>
  );
}

function DotInner(p: {
  width: number;
  height: number;
  rows: Row[];
  x: string;
  cur: (number | null)[];
  cmp: (number | null)[];
  format?: FormatInput;
  favorable: Favorable;
  zero: boolean;
  compare: boolean;
  labels: boolean;
  label: string;
  compareLabel: string;
}) {
  const L = useWords();
  const { width, height, rows, cur, cmp } = p;
  const n = rows.length;
  const { active, setActive, keyProps } = useActiveIndex(n, { describe: (i) => ({ label: String(names[i]), row: rows[i] }) });
  const names = rows.map((r) => String(r?.[p.x] ?? ""));
  const left = Math.min(Math.max(...names.map((s) => textWidth(s, AXIS_FONT)), 20) + 14, width * 0.36);
  const right = width - (p.labels ? 52 : 14);
  const top = 4;
  const bottom = height - 22;
  const vals = [...cur, ...cmp].filter((v): v is number => v !== null && v !== undefined);
  const { domain, ticks } = valueDomain(vals, { includeZero: p.zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
  const fx = tickFormatter(p.format, ticks);
  const sx = linearScale(domain, [left, right]);
  const band = bandScale(n, [top, bottom], { paddingInner: 0, paddingOuter: 0 });
  const cy = (i: number) => band(i) + band.bandwidth / 2;
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).y + top));

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Dot plot. Use arrow keys to read items." {...keyProps}>
        <XGrid ticks={ticks} x={sx} y0={top} y1={bottom} format={fx} labelY={bottom + 16} />
        {rows.map((_, i) => {
          const v = cur[i];
          const c = p.compare ? cmp[i] : null;
          const tone = c != null && v != null ? toneOf(v - c, p.favorable) : "neutral";
          return (
            <g key={i} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`}>
              <text x={left - 10} y={cy(i)} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
                {truncate(names[i], left - 14, AXIS_FONT)}
                <title>{names[i]}</title>
              </text>
              <line x1={left} x2={right} y1={cy(i)} y2={cy(i)} style={{ stroke: "var(--clui-grid)" }} strokeDasharray="1 3" />
              {c != null && v != null && <line x1={sx(c)} x2={sx(v)} y1={cy(i)} y2={cy(i)} style={{ stroke: toneColor(tone) }} strokeWidth={2} />}
              {c != null && <circle cx={sx(c)} cy={cy(i)} r={4.5} style={{ fill: "var(--clui-surface)", stroke: "var(--clui-ink-3)" }} strokeWidth={2} />}
              {v != null && <circle cx={sx(v)} cy={cy(i)} r={5} style={{ fill: tokens.series(0), stroke: "var(--clui-surface)" }} strokeWidth={2} />}
              {p.labels && v != null && (
                <text
                  x={c != null && c > v ? sx(v) - 9 : sx(v) + 9}
                  y={cy(i)}
                  dy="0.32em"
                  textAnchor={c != null && c > v ? "end" : "start"}
                  className="clui-label clui-halo"
                >
                  {formatValue(v, p.format)}
                </text>
              )}
            </g>
          );
        })}
        <rect x={0} y={top} width={width} height={Math.max(0, bottom - top)} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setActive(null)} />
      </svg>
      {active !== null && (
        <ChartTooltip row={rows[active]}
          x={sx(cur[active] ?? domain[0])}
          y={cy(active)}
          width={width}
          height={height}
          data={{
            title: names[active],
            rows: [
              { label: p.label, value: formatValue(cur[active], p.format, { context: "tooltip" }), color: tokens.series(0), shape: "dot" },
              ...(p.compare
                ? [
                    { label: p.compareLabel, value: formatValue(cmp[active], p.format, { context: "tooltip" }), color: "var(--clui-ink-3)", shape: "ring" as const },
                    { label: L.change, value: cur[active] != null && cmp[active] != null ? formatDelta(cur[active]! - cmp[active]!, p.format, "tooltip") : "–", strong: true },
                  ]
                : []),
            ],
          }}
        />
      )}
    </>
  );
}
