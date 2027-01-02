"use client";
// combo-chart.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type PointerEvent, type ReactElement } from "react";
import { AXIS_FONT, XLabels, YGrid, axisWidth } from "./core/axis";
import { color as tokens, PALETTE_SIZE, seriesColors } from "./core/color";
import { checkRows, column, type Row } from "./core/data";
import { formatValue, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, useSeriesToggle, type FrameProps, type LegendItem } from "./core/frame";
import { barPath, linePath, type Curve, type MaybePoint } from "./core/path";
import { bandScale, linearScale, valueDomain } from "./core/scale";
import { textWidth, truncate } from "./core/text";
import { useWords } from "./core/words";

export interface ComboMeasure {
  key: string;
  label?: string;
  format?: FormatInput;
  /** Draw this measure as bars or a line. */
  type?: "bar" | "line";
  /** Line measures only: include zero. Default false. */
  zero?: boolean;
}

export interface ComboChartProps<T extends object = Row> extends FrameProps<T> {
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the x-axis value (category or date) in each row. */
  x: string;
  /** Top panel. Default type "line". */
  top: ComboMeasure;
  /** Bottom panel. Default type "bar". */
  bottom: ComboMeasure;
  /** Share of the height given to the top panel. Default 0.45. */
  split?: number;
  /**
   * "panels" (default): each measure in its own panel with its own axis, the clearest way to read two units.
   * "overlay": one panel with two y axes, `bottom` on the left and `top` on the right (the classic bars-and-line
   * chart). Each axis is titled with its measure; use it when the reader needs both at one glance and space is short.
   */
  layout?: "panels" | "overlay";
}

// Keep MCP's first declaration stable. The series API is additive.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface ComboChartProps<T extends object = Row> {
  /** Bars and lines on one plot. Omit top and bottom when using series. */
  series?: ComboSeries[];
  /** Group bars side by side or stack bars that share an axis. */
  barLayout?: "grouped" | "stacked";
  /** Value format for the shared or left axis. */
  format?: FormatInput;
  /** Value format for series assigned to the right axis. */
  rightFormat?: FormatInput;
  /** Name the left value axis when using two axes. */
  yLabel?: string;
  /** Name the right value axis when using two axes. */
  rightLabel?: string;
}

export interface ComboSeries {
  key: string;
  type: "bar" | "line";
  label?: string;
  axis?: "left" | "right";
  color?: string;
  /** Lines only: "monotone" draws a smooth line through every point. Default "linear". */
  curve?: Curve;
}

export type ComboSeriesChartProps<T extends object = Row> = Omit<ComboChartProps<T>, "top" | "bottom" | "series"> & {
  top?: never;
  bottom?: never;
  series: ComboSeries[];
};

/**
 * Two measures in different units on the same periods, e.g. orders (bars) and average order value (line). Each
 * measure gets its own panel and its own honest axis, sharing one x axis and one crosshair. `layout="overlay"` draws
 * both in one panel with a second y axis instead, when that's what the reader expects.
 */
export function ComboChart<T extends object = Row>(props: ComboChartProps<T>): ReactElement;
export function ComboChart<T extends object = Row>(props: ComboSeriesChartProps<T>): ReactElement;
export function ComboChart({ split = 0.45, layout = "panels", height = 320, ...props }: ComboChartProps | ComboSeriesChartProps) {
  if (!props.series && props.top && props.bottom) {
    return <LegacyComboChart {...props} top={props.top} bottom={props.bottom} split={split} layout={layout} height={height} />;
  }
  return <ComboSeriesChart {...props} top={undefined} bottom={undefined} series={props.series ?? []} height={height} />;
}

function LegacyComboChart({ data, x, top, bottom, split = 0.45, layout = "panels", height = 320, ...frame }: ComboChartProps) {
  const topFormat = useFormat(top.format);
  const bottomFormat = useFormat(bottom.format);
  const t = { type: "line" as const, label: top.key, ...top, format: topFormat };
  const b = { type: "bar" as const, label: bottom.key, ...bottom, format: bottomFormat };
  const prep = useMemo(() => {
    const issues = checkRows(data, { xKey: x, valueKeys: [t.key, b.key], allowMissing: true });
    const rows = Array.isArray(data) ? data : [];
    return { issues, rows, tv: column(rows, t.key).values, bv: column(rows, b.key).values };
  }, [data, x, t.key, b.key]);
  const legend: LegendItem[] = [
    { key: t.key, label: t.label, color: tokens.series(0), shape: t.type === "line" ? "line" : "square" },
    { key: b.key, label: b.label, color: t.type === "bar" ? tokens.series(0) : tokens.context, shape: b.type === "line" ? "line" : "square" },
  ];
  const table = {
    columns: [
      { key: "x", label: x },
      { key: "t", label: t.label, align: "right" as const, format: (v: unknown) => formatValue(v as number, t.format, { context: "table" }) },
      { key: "b", label: b.label, align: "right" as const, format: (v: unknown) => formatValue(v as number, b.format, { context: "table" }) },
    ],
    rows: prep.rows.map((r, i) => ({ x: r?.[x], t: prep.tv[i], b: prep.bv[i] })),
  };
  const overlay = layout === "overlay";
  const summary = overlay
    ? `Chart with two y axes over ${prep.rows.length} periods: ${b.label} on the left axis and ${t.label} on the right axis.`
    : `Two-panel chart over ${prep.rows.length} periods: ${t.label} (top) and ${b.label} (bottom), each on its own axis.`;
  return (
    // overlay: the axis titles name both measures with their key, so a legend would repeat them
    <ChartFrame {...frame} height={height} issues={prep.issues} table={table} summary={summary} legend={overlay ? [] : legend}>
      {({ width }) => <ComboInner width={width} height={height} rows={prep.rows} x={x} t={t} b={b} tv={prep.tv} bv={prep.bv} split={split} overlay={overlay} />}
    </ChartFrame>
  );
}

function ComboInner(p: {
  width: number;
  height: number;
  rows: Row[];
  x: string;
  t: ComboMeasure & { label: string };
  b: ComboMeasure & { label: string };
  tv: (number | null)[];
  bv: (number | null)[];
  split: number;
  overlay: boolean;
}) {
  const { width, height, rows } = p;
  const n = rows.length;
  const { active, setActive, keyProps } = useActiveIndex(n, { describe: (i) => ({ label: String(rows[i]?.[p.x] ?? ""), row: rows[i] }) });
  const gapBetween = 34;
  const plotTop = p.overlay ? 28 : 16;
  const plotBottom = height - 24;
  const avail = plotBottom - plotTop - gapBetween;
  const tH = p.overlay ? (plotBottom - plotTop) / 2 : avail * Math.max(0.2, Math.min(0.8, p.split));
  const panels = p.overlay
    ? [
        { m: p.t, v: p.tv, y0: plotTop, y1: plotBottom },
        { m: p.b, v: p.bv, y0: plotTop, y1: plotBottom },
      ]
    : [
        { m: p.t, v: p.tv, y0: plotTop, y1: plotTop + tH },
        { m: p.b, v: p.bv, y0: plotTop + tH + gapBetween, y1: plotBottom },
      ];
  const colors = [tokens.series(0), p.overlay && p.t.type === "bar" ? tokens.series(1) : p.t.type === "bar" ? tokens.series(0) : tokens.context];
  const scales = panels.map((pn) => {
    const isBar = pn.m.type === "bar";
    const { domain, ticks } = valueDomain(pn.v.filter((v): v is number => v !== null), { includeZero: isBar || !!pn.m.zero, ticks: Math.max(2, Math.floor((pn.y1 - pn.y0) / 40)) });
    const f = tickFormatter(pn.m.format, ticks);
    return { domain, ticks, f, sy: linearScale(domain, [pn.y1, pn.y0]) };
  });
  // overlay: `bottom` reads on the left axis (with gridlines), `top` on the right axis (labels only)
  const left = p.overlay ? axisWidth(scales[1].ticks.map(scales[1].f)) : Math.max(...scales.map((s) => axisWidth(s.ticks.map(s.f))));
  const right = width - (p.overlay ? axisWidth(scales[0].ticks.map(scales[0].f)) : 8);
  const band = bandScale(n, [left, right], { paddingInner: 0.35, paddingOuter: 0.15 });
  const cx = (i: number) => band(i) + band.bandwidth / 2;
  const pairedBars = p.overlay && p.t.type === "bar" && p.b.type === "bar";
  const barGap = pairedBars ? Math.min(2, band.bandwidth / 6) : 0;
  const barW = Math.min(24, pairedBars ? (band.bandwidth - barGap) / 2 : band.bandwidth);
  const drawOrder = p.overlay && !(p.t.type === "bar" && p.b.type === "line") ? [1, 0] : [0, 1];
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).x + left));

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label={`${p.overlay ? "Chart with two y axes" : "Two-panel chart"}. Use arrow keys to read values.`} {...keyProps}>
        {p.overlay && (
          <g className="clui-axis" aria-hidden>
            {[1, 0].map((k) => {
              const atLeft = k === 1;
              const label = panels[k].m.label;
              const c = colors[k];
              const kx = atLeft ? 0 : width - textWidth(label, AXIS_FONT) - 16;
              return (
                <g key={k}>
                  <line x1={kx} x2={kx + 10} y1={9} y2={9} style={{ stroke: c, strokeWidth: panels[k].m.type === "bar" ? 6 : 2 }} />
                  <text x={atLeft ? 16 : width} y={9} dy="0.32em" textAnchor={atLeft ? "start" : "end"} className="clui-tick">
                    {label}
                  </text>
                </g>
              );
            })}
            {scales[0].ticks.map((tk) => (
              <text key={tk} x={right + 8} y={Math.round(scales[0].sy(tk)) + 0.5} dy="0.32em" className="clui-tick">
                {scales[0].f(tk)}
              </text>
            ))}
          </g>
        )}
        {drawOrder.map((k) => {
          const pn = panels[k];
          const s = scales[k];
          const c = colors[k];
          return (
            <g key={k}>
              {!p.overlay && (
                <text x={left} y={pn.y0 - 6} className="clui-annot">
                  {pn.m.label}
                </text>
              )}
              {(!p.overlay || k === 1) && <YGrid ticks={s.ticks} y={s.sy} x0={left} x1={right} format={s.f} />}
              {pn.m.type === "bar"
                ? pn.v.map((v, i) => {
                    if (v === null) return null;
                    const y0 = s.sy(Math.max(0, v));
                    const h = Math.abs(s.sy(v) - s.sy(0));
                    const offset = pairedBars ? (k === 0 ? -1 : 1) * (barW + barGap) / 2 : 0;
                    return <path key={i} d={barPath(cx(i) + offset - barW / 2, y0, barW, h, 3, v >= 0 ? "up" : "down")} style={{ fill: c }} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`} />;
                  })
                : (() => {
                    const pts: MaybePoint[] = pn.v.map((v, i) => (v === null ? null : [cx(i), s.sy(v)]));
                    return (
                      <>
                        <path d={linePath(pts)} fill="none" style={{ stroke: c }} strokeWidth={2} strokeLinejoin="round" />
                        {pts.map((pt, i) => (pt && n <= 24 ? <circle key={i} cx={pt[0]} cy={pt[1]} r={3} style={{ fill: c, stroke: "var(--clui-surface)" }} strokeWidth={1.5} /> : null))}
                      </>
                    );
                  })()}
            </g>
          );
        })}
        <XLabels positions={rows.map((_, i) => cx(i))} labels={rows.map((r) => String(r?.[p.x] ?? ""))} y={plotBottom + 17} anchorEnds x0={left - 8} x1={width} />
        {active !== null && <line x1={cx(active)} x2={cx(active)} y1={plotTop} y2={plotBottom} style={{ stroke: "var(--clui-axis)" }} />}
        <rect x={left} y={0} width={Math.max(0, right - left)} height={plotBottom} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setActive(null)} />
      </svg>
      {active !== null && (
        <ChartTooltip row={rows[active]}
          x={cx(active)}
          y={plotTop + tH}
          width={width}
          height={height}
          data={{
            title: String(rows[active]?.[p.x] ?? ""),
            rows: [
              { label: p.t.label, value: formatValue(p.tv[active], p.t.format, { context: "tooltip" }), color: colors[0], shape: p.t.type === "line" ? "line" : "square" },
              { label: p.b.label, value: formatValue(p.bv[active], p.b.format, { context: "tooltip" }), color: colors[1], shape: p.b.type === "line" ? "line" : "square" },
            ],
          }}
        />
      )}
    </>
  );
}

type PlotSeries = ComboSeries & { label: string; color: string; values: (number | null)[] };
type ComboAxis = "left" | "right";

function ComboSeriesChart({ data, x, series, barLayout = "grouped", format: formatIn, rightFormat: rightFormatIn, yLabel, rightLabel, height = 320, ...frame }: ComboSeriesChartProps) {
  const format = useFormat(formatIn);
  const rightFormat = useFormat(rightFormatIn ?? formatIn);
  const words = useWords(frame.words);
  const prep = useMemo(() => {
    const keys = series.map((measure) => measure.key);
    const rows = Array.isArray(data) ? data : [];
    const issues = checkRows(data, { xKey: x, valueKeys: keys, maxSeries: PALETTE_SIZE, allowMissing: true });
    if (!keys.length) issues.push({ level: "error", message: "Add at least one bar or line series." });
    if (new Set(keys).size !== keys.length) issues.push({ level: "error", message: "Use a different key for each combo series." });
    return { rows, issues, values: new Map(keys.map((key) => [key, column(rows, key).values])) };
  }, [data, x, series]);
  const colors = seriesColors(series);
  const measures: PlotSeries[] = series.map((m) => ({ ...m, label: m.label ?? m.key, color: colors[m.key], values: prep.values.get(m.key)! }));
  const twoAxes = measures.some((m) => m.axis === "right") && measures.some((m) => m.axis !== "right");
  const toggles = useSeriesToggle(measures.map((m) => m.key));
  const forAxis = (m: ComboSeries) => m.axis === "right" ? rightFormat : format;
  const table = {
    columns: [{ key: "category", label: x }, ...measures.map((m, j) => ({
      key: String(j), label: m.label, align: "right" as const,
      format: (v: unknown) => formatValue(v as number, forAxis(m), { context: "table" }),
    }))],
    get rows() {
      return prep.rows.map((row, i) => Object.fromEntries([
        ["category", row?.[x]], ...measures.map((m, j) => [String(j), m.values[i]]),
      ]));
    },
  };
  const labels = prep.rows.map((r) => String(r?.[x] ?? ""));
  const legend = measures.map((m): LegendItem => ({
    key: m.key, label: m.axis === "right" && twoAxes ? `${m.label} (${words.rightAxis})` : m.label,
    color: m.color, shape: m.type === "bar" ? "square" : "line",
  }));
  const summary = `Combo chart over ${labels.length} categories, ${twoAxes ? "two value axes" : "one value axis"}. ${legend.map((m) => m.label).join(", ")}.`;
  return (
    <ChartFrame {...frame} issueFormat={format} height={height} issues={prep.issues} table={table} summary={summary} legend={legend}
      legendHidden={toggles.hidden} onLegendToggle={toggles.toggle}>
      {({ width }) => (
        <SharedComboPlot width={width} height={height} rows={prep.rows} labels={labels} measures={measures.filter((m) => !toggles.hidden.has(m.key))}
          stacked={barLayout === "stacked"} format={format} rightFormat={rightFormat} yLabel={yLabel} rightLabel={rightLabel} />
      )}
    </ChartFrame>
  );
}

function comboBarRanges(measures: PlotSeries[], count: number, stacked: boolean) {
  const totals = new Map<ComboAxis, { pos: number[]; neg: number[] }>();
  return measures.filter((m) => m.type === "bar").map((measure) => {
    const axis = measure.axis ?? "left";
    if (!totals.has(axis)) totals.set(axis, { pos: Array(count).fill(0), neg: Array(count).fill(0) });
    const running = totals.get(axis)!;
    const ranges = measure.values.map((value, i): [number, number] | null => {
      if (value === null) return null;
      if (!stacked) return [0, value];
      const totalsBySign = value < 0 ? running.neg : running.pos;
      const start = totalsBySign[i];
      totalsBySign[i] += value;
      return [start, totalsBySign[i]];
    });
    return { measure, axis, ranges, running };
  });
}

function SharedComboPlot({ width, height, rows, labels, measures, stacked, format, rightFormat, yLabel, rightLabel }: {
  width: number; height: number; rows: Row[]; labels: string[]; measures: PlotSeries[]; stacked: boolean;
  format?: FormatInput; rightFormat?: FormatInput; yLabel?: string; rightLabel?: string;
}) {
  const barRanges = comboBarRanges(measures, rows.length, stacked);
  const lines = measures.filter((m) => m.type === "line");
  const axisTitle = (axis: ComboAxis) => (axis === "right" ? rightLabel : yLabel)
    ?? Array.from(new Set(measures.filter((m) => (m.axis ?? "left") === axis).map((m) => m.label))).join(", ");
  const hasRight = measures.some((m) => m.axis === "right");
  const hasLeft = measures.some((m) => m.axis !== "right") || !hasRight;
  const top = hasRight || yLabel ? 25 : 8;
  const bottom = Math.max(top + 1, height - 23);
  const scaled = (axis: ComboAxis, fmt?: FormatInput) => {
    const values: number[] = [];
    for (const m of lines) if ((m.axis ?? "left") === axis) for (const v of m.values) if (v !== null) values.push(v);
    const bars = barRanges.filter((b) => b.axis === axis);
    for (const b of bars) for (const r of b.ranges) if (r) values.push(r[0], r[1]);
    const axisDomain = valueDomain(values, { includeZero: bars.length > 0, ticks: Math.max(2, Math.floor((bottom - top) / 42)) });
    return { ...axisDomain, format: tickFormatter(fmt, axisDomain.ticks), scale: linearScale(axisDomain.domain, [bottom, top]) };
  };
  const axes = { left: scaled("left", format), right: scaled("right", rightFormat) };
  const left = Math.min(width * 0.26, hasLeft ? axisWidth(axes.left.ticks.map(axes.left.format)) : 8);
  const right = Math.max(left + 1, width - (hasRight ? Math.min(width * 0.26, axisWidth(axes.right.ticks.map(axes.right.format))) : 8));
  const band = bandScale(rows.length, [left, right], { paddingInner: 0.28, paddingOuter: 0.15 });
  const cx = (i: number) => band(i) + band.bandwidth / 2;
  const slots = stacked ? [...new Set(barRanges.map((b) => b.axis))] : barRanges.map((b) => b.measure.key);
  const slotsWidth = Math.min(band.bandwidth, slots.length * 38);
  const slot = slotsWidth / Math.max(1, slots.length);
  const barWidth = Math.max(0, slot - Math.min(2, slot * 0.18));
  const describe = (i: number) => ({
    title: labels[i],
    rows: measures.map((m) => ({
      label: m.label, value: formatValue(m.values[i], m.axis === "right" ? rightFormat : format, { context: "tooltip" }),
      color: m.color, shape: m.type === "bar" ? "square" as const : "line" as const,
    })),
  });
  const { active, setActive, selectIndex, keyProps } = useActiveIndex(rows.length, {
    describe: (i) => ({ label: labels[i], row: rows[i] }),
  });
  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart"
        aria-label="Combo chart. Use arrow keys to read values." {...keyProps}>
        <YGrid {...(hasLeft ? axes.left : axes.right)} y={(hasLeft ? axes.left : axes.right).scale} x0={left} x1={right} labels={hasLeft} />
        {top > 8 && (
          <g className="clui-axis" aria-hidden>
            {hasLeft && <text x={0} y={12} className="clui-tick">{truncate(axisTitle("left"), hasRight ? width / 2 - 8 : width, AXIS_FONT)}</text>}
            {hasRight && <text x={width} y={12} textAnchor="end" className="clui-tick">{truncate(axisTitle("right"), hasLeft ? width / 2 - 8 : width, AXIS_FONT)}</text>}
            {hasRight && axes.right.ticks.map((v) => <text key={v} x={right + 5} y={axes.right.scale(v)} dy="0.32em" className="clui-tick">{axes.right.format(v)}</text>)}
          </g>
        )}
        {barRanges.map(({ measure, axis, ranges, running }) => {
          const y = axes[axis].scale;
          const slotIndex = slots.indexOf(stacked ? axis : measure.key);
          return <g key={measure.key} data-clui-combo-series={measure.key}>{ranges.map((range, i) => {
            if (!range || range[0] === range[1]) return null;
            const [start, end] = range;
            const up = end > start;
            const span = Math.abs(y(end) - y(start));
            const outer = !stacked || end === (up ? running.pos[i] : running.neg[i]);
            const gap = Math.min(1, span / 4);
            const startGap = stacked && start !== 0 ? gap : 0;
            const endGap = outer ? 0 : gap;
            return <path key={i} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`} style={{ fill: measure.color }}
              d={barPath(cx(i) - slotsWidth / 2 + (slotIndex + 0.5) * slot - barWidth / 2, Math.min(y(start), y(end)) + (up ? endGap : startGap),
                barWidth, span - startGap - endGap, outer ? 4 : 0, up ? "up" : "down")} />;
          })}</g>;
        })}
        {lines.map((m) => {
          const y = axes[m.axis ?? "left"].scale;
          const points: MaybePoint[] = m.values.map((v, i) => v === null ? null : [cx(i), y(v)]);
          return (
            <g key={m.key} data-clui-combo-series={m.key}>
              <path d={linePath(points, m.curve)} fill="none" style={{ stroke: m.color }} strokeWidth={2} strokeLinejoin="round" />
              {points.map((point, i) => point && (points.length <= 24 || (!points[i - 1] && !points[i + 1]))
                ? <circle key={i} cx={point[0]} cy={point[1]} r={3} style={{ fill: m.color, stroke: tokens.surface }} strokeWidth={1.5} />
                : null)}
            </g>
          );
        })}
        <XLabels positions={labels.map((_, i) => cx(i))} labels={labels} y={bottom + 17} anchorEnds x0={left - 8} x1={width} />
        {active !== null && <line x1={cx(active)} x2={cx(active)} y1={top} y2={bottom} style={{ stroke: tokens.axis }} />}
        <rect x={left} y={top} width={right - left} height={bottom - top} fill="transparent"
          onPointerMove={(e) => setActive(band.indexAt(localPoint(e).x + left))}
          onPointerDown={(e) => setActive(band.indexAt(localPoint(e).x + left))}
          onClick={() => { if (active !== null) selectIndex(active); }} onPointerLeave={(e) => { if (e.pointerType !== "touch") setActive(null); }} />
      </svg>
      {active !== null && <ChartTooltip row={rows[active]} x={cx(active)} y={(top + bottom) / 2} width={width} height={height} data={describe(active)} />}
    </>
  );
}
