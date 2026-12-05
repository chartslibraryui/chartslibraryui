"use client";
// core/series.tsx · ChartslibraryUI 1.5.1 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

/**
 * Shared engine for line, area, stacked-area, step and index charts: one x axis (categories or time), one y axis
 * (never two), gaps for missing values, forecast/partial periods, end labels, a crosshair tooltip and keyboard
 * navigation. The public chart files (line-chart.tsx, area-chart.tsx, ...) are thin wrappers around it.
 */

import { useMemo, type PointerEvent } from "react";
import { AXIS_FONT, PeriodShade, RefLine, XLabels, YGrid, axisWidth, placeEndLabels } from "./axis";
import { seriesColors, PALETTE_SIZE } from "./color";
import { checkRows, column, parseDate, type Issue, type Row } from "./data";
import { formatDate, formatValue, tickFormatter, type DateGrain, type FormatInput } from "./format";
import {
  ChartFrame,
  ChartTooltip,
  localPoint,
  useActiveIndex,
  useSeriesToggle,
  type FrameProps,
  type LegendItem,
  type TableData,
  type TooltipRow,
} from "./frame";
import { areaPath, isolatedPoints, linePath, type Curve, type MaybePoint } from "./path";
import { linearScale, nearestIndex, pointScale, timeTicks, valueDomain } from "./scale";
import { agree, plural, textWidth } from "./text";
import { useWords } from "./words";
import { useFormat, useLocale } from "./provider";

export interface SeriesDef {
  key: string;
  label?: string;
  /** Any CSS colour. Defaults to the categorical order (or grey context when `highlight` is used). */
  color?: string;
  /** Draw this whole series dashed (e.g. a plan or target line). */
  dashed?: boolean;
}

export type SeriesInput = string | SeriesDef;

export interface Reference {
  value: number;
  label?: string;
}

export interface SeriesChartProps<T extends object = Row> extends FrameProps<T> {
  data: T[];
  /** Key of the x value in each row. */
  x: string;
  series: SeriesInput[];
  /** "category" treats x as labels (default); "time" reads ISO strings, Date or ms and spaces by real time. */
  xType?: "category" | "time";
  /** Date grain used to label time axes and tooltips. Auto-detected if omitted. */
  grain?: DateGrain;
  /** Y value format, e.g. "currency", { kind: "percent" }, or a function. */
  format?: FormatInput;
  curve?: Curve;
  /** Series key(s) to emphasise; others are drawn as grey context. */
  highlight?: string | string[];
  /** x value(s) to emphasise, e.g. the selected month: shaded behind the lines and marked in the tooltip. */
  highlightX?: string | number | Date | (string | number | Date)[];
  /** First x value that is a forecast. From there on lines are dashed and the region is shaded. */
  forecastFrom?: string | number | Date;
  /** First x value that is an incomplete period (e.g. month to date). */
  partialFrom?: string | number | Date;
  /** Include zero in the y axis. Default true; set false to zoom in on a rate (lines only). */
  zero?: boolean;
  /** Fixed y domain; null keeps the computed bound. */
  yDomain?: [number | null, number | null];
  references?: Reference[];
  /** Dots on every point. Default: only when there are few points. */
  markers?: boolean;
  /** Series names at the line ends. Default: on when up to 4 series fit. */
  endLabels?: boolean;
  /** Show the legend. Default: on for 2+ series. */
  legend?: boolean;
  /** Click legend entries to hide/show series. Default true for 2+ series. */
  toggleable?: boolean;
}

export type SeriesKind = "line" | "area" | "stacked" | "stacked100";

const DAY = 86_400_000;
/** Vertical space between two end labels: 11px text plus its halo and a clear gap. */
const END_LABEL_GAP = 17;

function guessGrain(times: number[]): DateGrain {
  if (times.length < 2) return "day";
  const gaps = times
    .slice(1)
    .map((t, i) => t - times[i])
    .filter((g) => g > 0)
    .sort((a, b) => a - b);
  const g = gaps[Math.floor(gaps.length / 2)] ?? DAY;
  if (g >= 360 * DAY) return "year";
  if (g >= 89 * DAY) return "quarter";
  if (g >= 27 * DAY) return "month";
  if (g >= 6.5 * DAY) return "week";
  return "day";
}

export function normalizeSeries(series: SeriesInput[]): SeriesDef[] {
  return (series ?? []).map((s) => (typeof s === "string" ? { key: s, label: s } : { ...s, label: s.label ?? s.key }));
}

/** Index of the first x at or after `from`, or -1. */
function indexFrom(xs: unknown[], times: number[] | null, from: string | number | Date | undefined): number {
  if (from === undefined || from === null) return -1;
  if (times) {
    const t = parseDate(from);
    if (t === null) return -1;
    return times.findIndex((v) => v >= t);
  }
  return xs.findIndex((v) => String(v) === String(from));
}

export function SeriesChart(props: SeriesChartProps & { kind: SeriesKind; summaryName?: string }) {
  const format = useFormat(props.format);
  const {
    data,
    x,
    series: seriesInput,
    xType = "category",
    format: _format, // eslint-disable-line @typescript-eslint/no-unused-vars
    curve = "linear",
    highlight,
    highlightX,
    forecastFrom,
    partialFrom,
    zero = true,
    yDomain,
    references = [],
    markers,
    endLabels,
    legend,
    toggleable,
    kind,
    summaryName,
    height = 280,
    ...frame
  } = props;

  const series = useMemo(() => normalizeSeries(seriesInput), [seriesInput]);
  const keys = series.map((s) => s.key);
  const toggle = useSeriesToggle(keys);
  const stacked = kind === "stacked" || kind === "stacked100";

  const keySig = keys.join("|");
  const prepared = useMemo(() => {
    const issues: Issue[] = checkRows(data, {
      xKey: x,
      valueKeys: keys,
      maxSeries: PALETTE_SIZE,
      allowMissing: true,
    });
    const rows = Array.isArray(data) ? data : [];
    let times: number[] | null = null;
    let order = rows.map((_, i) => i);
    if (xType === "time" && rows.length) {
      const parsed = rows.map((r) => parseDate(r?.[x]));
      const bad = parsed.filter((t) => t === null).length;
      if (bad) issues.push({ level: "error", message: `${plural(bad, "row")} ${agree(bad, "have")} an unreadable date in "${x}".` });
      order = order.filter((i) => parsed[i] !== null).sort((a, b) => parsed[a]! - parsed[b]!);
      times = order.map((i) => parsed[i]!);
    }
    const sorted = order.map((i) => rows[i]);
    const cols = Object.fromEntries(keys.map((k) => [k, column(sorted, k).values]));
    if (stacked) {
      for (const k of keys) {
        if (cols[k].some((v) => v !== null && v < 0)) {
          issues.push({
            level: "error",
            message: `Stacked areas can't show negative values ("${k}" has some). Use a line chart or stacked bars.`,
          });
          break;
        }
      }
    }
    return { issues, rows: sorted, times, cols };
  }, [data, x, keySig, xType, stacked]); // eslint-disable-line react-hooks/exhaustive-deps

  const { issues, rows, times, cols } = prepared;
  const n = rows.length;
  const grain = props.grain ?? (times ? guessGrain(times) : "month");
  const xLabel = (i: number) =>
    times ? formatDate(times[i], grain, "long") : String(rows[i]?.[x] ?? "");

  const colors = seriesColors(series, highlight);
  const visible = series.filter((s) => !toggle.hidden.has(s.key));

  // stacked values: per index, cumulative bottom/top for each visible series. Any missing cell breaks the column.
  const visibleSig = visible.map((s) => s.key).join("|");
  const stack = useMemo(() => {
    if (!stacked) return null;
    const bottoms: Record<string, (number | null)[]> = {};
    const tops: Record<string, (number | null)[]> = {};
    const totals: (number | null)[] = [];
    for (let i = 0; i < n; i++) {
      const vals = visible.map((s) => cols[s.key]?.[i] ?? null);
      const broken = vals.some((v) => v === null);
      const total = broken ? null : vals.reduce<number>((a, b) => a + (b ?? 0), 0);
      totals.push(total);
      let acc = 0;
      visible.forEach((s, j) => {
        bottoms[s.key] ??= [];
        tops[s.key] ??= [];
        if (broken || total === null || (kind === "stacked100" && total === 0)) {
          bottoms[s.key].push(null);
          tops[s.key].push(null);
          return;
        }
        const v = kind === "stacked100" ? vals[j]! / total : vals[j]!;
        bottoms[s.key].push(acc);
        acc += v;
        tops[s.key].push(acc);
      });
    }
    return { bottoms, tops, totals };
  }, [stacked, kind, n, cols, visibleSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const yFormat: FormatInput | undefined = kind === "stacked100" ? { kind: "percent", decimals: 0 } : format;

  const fIndex = indexFrom(rows.map((r) => r?.[x]), times, forecastFrom);
  const pIndex = indexFrom(rows.map((r) => r?.[x]), times, partialFrom);
  const hxIndexes = (highlightX === undefined ? [] : Array.isArray(highlightX) ? highlightX : [highlightX])
    .map((v) => {
      if (times) {
        const t = parseDate(v);
        return t === null ? -1 : times.indexOf(t);
      }
      return rows.findIndex((r) => String(r?.[x]) === String(v));
    })
    .filter((i) => i >= 0);
  const splitAt = fIndex > 0 ? fIndex : pIndex > 0 ? pIndex : -1;

  const allValues: number[] = [];
  if (stack) {
    for (const k of Object.keys(stack.tops)) for (const v of stack.tops[k]) if (v !== null) allValues.push(v);
  } else {
    for (const s of visible) for (const v of cols[s.key] ?? []) if (v !== null) allValues.push(v);
  }
  for (const r of references) allValues.push(r.value);

  const tableData: TableData = {
    columns: [
      { key: "__x", label: x },
      ...series.map((s) => ({
        key: s.key,
        label: s.label!,
        align: "right" as const,
        format: (v: unknown) => formatValue(v as number, format, { context: "table" }),
      })),
    ],
    rows: rows.map((r, i) => ({
      __x: times ? new Date(times[i]).toISOString().slice(0, 10) : r?.[x],
      ...Object.fromEntries(series.map((s) => [s.key, cols[s.key]?.[i] ?? null])),
    })),
  };

  const legendItems: LegendItem[] =
    legend === false || (legend === undefined && series.length < 2)
      ? []
      : series.map((s) => ({
          key: s.key,
          label: s.label!,
          color: colors[s.key],
          shape: stacked || kind === "area" ? "square" : s.dashed ? "dash" : "line",
        }));

  const summary = buildSummary(summaryName ?? kind, series, cols, n, xLabel, format);

  return (
    <ChartFrame
      {...frame}
      height={height}
      issues={issues}
      table={tableData}
      summary={summary}
      legend={legendItems}
      legendHidden={toggle.hidden}
      onLegendToggle={(toggleable ?? series.length > 1) ? toggle.toggle : undefined}
      onLegendHover={toggle.setFocus}
    >
      {({ width }) => (
        <SeriesPlot
          width={width}
          height={height}
          n={n}
          times={times}
          rows={rows}
          x={x}
          grain={grain}
          series={series}
          visible={visible}
          cols={cols}
          stack={stack}
          kind={kind}
          colors={colors}
          curve={curve}
          yFormat={yFormat}
          format={format}
          allValues={allValues}
          zero={zero || kind !== "line"}
          yDomain={kind === "stacked100" ? [0, 1] : yDomain}
          references={references}
          markers={markers}
          endLabels={endLabels}
          fIndex={fIndex}
          pIndex={pIndex}
          splitAt={splitAt}
          xLabel={xLabel}
          focus={toggle.focus}
          highlight={highlight}
          highlightX={hxIndexes}
        />
      )}
    </ChartFrame>
  );
}

function buildSummary(
  name: string,
  series: SeriesDef[],
  cols: Record<string, (number | null)[]>,
  n: number,
  xLabel: (i: number) => string,
  format?: FormatInput,
) {
  if (!n) return `${name} chart with no data.`;
  const parts = series.slice(0, 4).map((s) => {
    const vals = (cols[s.key] ?? []).filter((v): v is number => v !== null);
    if (!vals.length) return `${s.label}: no values`;
    const first = vals[0];
    const last = vals[vals.length - 1];
    return `${s.label} from ${formatValue(first, format)} to ${formatValue(last, format)} (min ${formatValue(
      Math.min(...vals),
      format,
    )}, max ${formatValue(Math.max(...vals), format)})`;
  });
  return `${name[0].toUpperCase()}${name.slice(1)} chart, ${n} points from ${xLabel(0)} to ${xLabel(n - 1)}. ${parts.join(
    "; ",
  )}.${series.length > 4 ? ` ${series.length - 4} more series in the table view.` : ""} Use arrow keys to read values.`;
}

interface PlotProps {
  width: number;
  height: number;
  n: number;
  times: number[] | null;
  rows: Row[];
  x: string;
  grain: DateGrain;
  series: SeriesDef[];
  visible: SeriesDef[];
  cols: Record<string, (number | null)[]>;
  stack: { bottoms: Record<string, (number | null)[]>; tops: Record<string, (number | null)[]>; totals: (number | null)[] } | null;
  kind: SeriesKind;
  colors: Record<string, string>;
  curve: Curve;
  yFormat?: FormatInput;
  format?: FormatInput;
  allValues: number[];
  zero: boolean;
  yDomain?: [number | null, number | null];
  references: Reference[];
  markers?: boolean;
  endLabels?: boolean;
  fIndex: number;
  pIndex: number;
  splitAt: number;
  xLabel: (i: number) => string;
  focus: string | null;
  highlight?: string | string[];
  highlightX: number[];
}

function SeriesPlot(p: PlotProps) {
  const locale = useLocale(p.format);
  const L = useWords();
  const { width, height, n, times, cols, stack, kind, colors, curve, visible } = p;
  const { active, setActive, keyProps } = useActiveIndex(n, { describe: (i) => ({ label: p.xLabel(i), row: p.rows[i] }) });
  const stacked = !!stack;

  const tickCount = Math.max(2, Math.min(6, Math.floor(height / 50)));
  const { domain, ticks } = valueDomain(p.allValues, { includeZero: p.zero, ticks: tickCount, domain: p.yDomain });
  const fmtTick = tickFormatter(p.yFormat, ticks);
  const tickLabels = ticks.map(fmtTick);

  // end labels: names at line ends (lines only, up to 4 visible series, enough width)
  const lastIndex = (key: string) => {
    const vals = stacked ? stack!.tops[key] : cols[key];
    for (let i = (vals?.length ?? 0) - 1; i >= 0; i--) if (vals[i] !== null) return i;
    return -1;
  };
  const wantEnd =
    p.endLabels ?? (kind === "line" && visible.length >= 2 && visible.length <= 4 && width >= 420);
  const endLabelWidth = wantEnd
    ? Math.min(146, Math.max(...visible.map((s) => textWidth(s.label!, AXIS_FONT))) + 20)
    : 0;

  const forecastLabel = p.fIndex > 0 || p.pIndex > 0;
  const top = forecastLabel ? 20 : 8;
  const bottom = height - 24;
  const left = axisWidth(tickLabels);
  const right = width - Math.max(10, endLabelWidth);

  const y = linearScale(domain, [bottom, top]);
  const xs: number[] = (() => {
    if (times && times.length) {
      const t0 = times[0];
      const t1 = times[times.length - 1];
      const sx = linearScale([t0, t1 === t0 ? t0 + 1 : t1], [left + 4, right - 4]);
      return times.map((t) => (t1 === t0 ? (left + right) / 2 : sx(t)));
    }
    const ps = pointScale(n, [left, right], Math.min(24, (right - left) / Math.max(2, n) / 2));
    return Array.from({ length: n }, (_, i) => ps(i));
  })();

  const pts = (vals: (number | null)[] | undefined): MaybePoint[] =>
    (vals ?? []).map((v, i) => (v === null || v === undefined ? null : [xs[i], y(v)]));

  // x axis labels
  let xAxis;
  if (times && times.length > 1) {
    const { ticks: tt, grain: tg } = timeTicks(times[0], times[times.length - 1], Math.max(2, Math.floor((right - left) / 80)));
    const sx = linearScale([times[0], times[times.length - 1]], [left + 4, right - 4]);
    xAxis = (
      <XLabels
        positions={tt.map((t) => sx(t))}
        labels={tt.map((t) => formatDate(t, tg === "week" ? "day" : tg))}
        y={bottom + 17}
        anchorEnds
        x0={left - 8}
        x1={width}
        ticks
        tickTop={bottom}
      />
    );
  } else {
    xAxis = (
      <XLabels
        positions={xs}
        labels={p.rows.map((r, i) => (times ? formatDate(times[i], p.grain) : String(r?.[p.x] ?? "")))}
        y={bottom + 17}
        anchorEnds
        x0={left - 8}
        x1={width}
      />
    );
  }

  const splitX = (idx: number) => (idx <= 0 ? null : (xs[idx - 1] + xs[idx]) / 2);
  const fx = splitX(p.fIndex);
  const px = splitX(p.pIndex);

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const { x: mx } = localPoint(e);
    const px0 = mx + left;
    setActive(times ? nearestIndex(xs, px0) : nearestIndex(xs, px0));
  };

  const isDim = (key: string) => p.focus !== null && p.focus !== key;
  const hl = p.highlight === undefined ? null : new Set(Array.isArray(p.highlight) ? p.highlight : [p.highlight]);
  // context series first so highlighted ones sit on top
  const drawOrder = [...visible].sort((a, b) => Number(hl?.has(a.key) ?? 0) - Number(hl?.has(b.key) ?? 0));

  const showMarkers = p.markers ?? n <= 12;

  const lines = drawOrder.map((s) => {
    const vals = stacked ? stack!.tops[s.key] : cols[s.key];
    const all = pts(vals);
    const c = colors[s.key];
    const isContext = hl !== null && !hl.has(s.key);
    const strokeW = isContext ? 1.5 : 2;
    const solid = p.splitAt > 0 ? all.map((pt, i) => (i < p.splitAt ? pt : null)) : all;
    const dashed = p.splitAt > 0 ? all.map((pt, i) => (i >= p.splitAt - 1 ? pt : null)) : [];
    const areaFill =
      kind === "line"
        ? null
        : stacked
          ? areaPath(all, pts(stack!.bottoms[s.key]), curve)
          : areaPath(all, y(Math.max(domain[0], Math.min(0, domain[1]))), curve);
    const dots = showMarkers ? all : isolatedPoints(all);
    return (
      <g key={s.key} className={`clui-mark${isDim(s.key) ? " clui-dim" : ""}`}>
        {areaFill && (
          <path d={areaFill} style={{ fill: c, opacity: stacked ? 0.85 : 0.12 }} stroke="none" />
        )}
        {stacked && <path d={linePath(solid, curve)} style={{ stroke: "var(--clui-surface)" }} strokeWidth={1.5} fill="none" />}
        {!stacked && (
          <>
            <path
              d={linePath(solid, curve)}
              style={{ stroke: c }}
              strokeWidth={strokeW}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? "5 4" : undefined}
            />
            {dashed.length > 0 && (
              <path
                d={linePath(dashed, curve)}
                style={{ stroke: c }}
                strokeWidth={strokeW}
                fill="none"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            )}
          </>
        )}
        {!stacked &&
          dots.map((pt, i) =>
            pt ? (
              <circle
                key={i}
                cx={pt[0]}
                cy={pt[1]}
                r={3.5}
                style={{ fill: c, stroke: "var(--clui-surface)" }}
                strokeWidth={1.5}
              />
            ) : null,
          )}
      </g>
    );
  });

  // end labels
  let endLabelEls = null;
  if (wantEnd && endLabelWidth) {
    const items = visible
      .map((s) => ({ s, i: lastIndex(s.key) }))
      .filter((o) => o.i >= 0)
      .map((o) => {
        const v = stacked ? stack!.tops[o.s.key][o.i]! : cols[o.s.key][o.i]!;
        return { ...o, y: y(v) };
      });
    // Lines that end close together get their labels spread apart, each tied to its line by a short leader.
    const placed = placeEndLabels(
      items.map((o) => o.y),
      END_LABEL_GAP,
      top,
      bottom,
      64,
    );
    if (placed) {
      const moved = items.some((o, k) => Math.abs(placed[k] - o.y) > 3);
      endLabelEls = items.map((o, k) => {
        const x0 = xs[o.i];
        const tx = x0 + (moved ? 14 : 8);
        return (
          <g key={o.s.key} className={isDim(o.s.key) ? "clui-dim" : undefined}>
            {moved && (
              <path
                d={`M${x0 + 3},${o.y}C${x0 + 8},${o.y} ${x0 + 6},${placed[k]} ${tx - 2},${placed[k]}`}
                fill="none"
                style={{ stroke: colors[o.s.key], strokeWidth: 1, opacity: 0.7 }}
              />
            )}
            <text x={tx} y={placed[k]} dy="0.32em" className="clui-label clui-halo">
              {o.s.label}
            </text>
          </g>
        );
      });
    }
  }

  // tooltip
  let tip = null;
  if (active !== null && active < n) {
    const order = stacked ? [...visible].reverse() : visible;
    const rows: TooltipRow[] = order.map((s) => {
      const v = cols[s.key]?.[active] ?? null;
      const share =
        kind === "stacked100" && stack && stack.totals[active] ? (v ?? 0) / stack.totals[active]! : null;
      return {
        label: s.label!,
        value: formatValue(v, p.format, { context: "tooltip" }),
        note: share !== null ? `(${formatValue(share, { kind: "percent", decimals: 0, locale })})` : undefined,
        color: colors[s.key],
        shape: (stacked || kind === "area" ? "square" : "line") as "square" | "line",
      };
    });
    if (stacked && visible.length > 1) {
      rows.push({
        label: L.total,
        value: formatValue(stack!.totals[active], p.format, { context: "tooltip" }),
        strong: true,
      });
    }
    const tags = [
      p.fIndex > 0 && active >= p.fIndex ? L.forecast : null,
      p.pIndex > 0 && active >= p.pIndex ? "Partial period" : null,
    ].filter(Boolean);
    const anyVal = visible.map((s) => (stacked ? stack!.tops[s.key][active] : cols[s.key]?.[active])).find((v) => v !== null && v !== undefined);
    tip = (
      <ChartTooltip
        x={xs[active]}
        y={anyVal !== undefined && anyVal !== null ? y(anyVal) : (top + bottom) / 2}
        width={width}
        height={height}
        data={{ title: p.xLabel(active), rows, footer: tags.length ? tags.join(" · ") : undefined }}
      />
    );
  }

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Chart. Use arrow keys to read values." {...keyProps}>
        {fx !== null && <PeriodShade x0={fx} x1={right} top={top - 14} bottom={bottom} label={L.forecast} />}
        {px !== null && (fx === null || px < fx) && (
          <PeriodShade x0={px} x1={fx ?? right} top={top - 14} bottom={bottom} label={L.partial} kind="partial" />
        )}
        <YGrid ticks={ticks} y={y} x0={left} x1={right} format={fmtTick} />
        {p.highlightX.map((i) => {
          const half = n > 1 ? Math.abs((xs[Math.min(n - 1, i + 1)] - xs[Math.max(0, i - 1)]) / (i === 0 || i === n - 1 ? 2 : 4)) : 12;
          const w = Math.max(10, Math.min(half * 2, 48));
          return (
            <rect
              key={`hx${i}`}
              x={xs[i] - w / 2}
              y={top}
              width={w}
              height={bottom - top}
              rx={3}
              className="clui-highlight-x"
              style={{ fill: "var(--clui-highlight-bg)", stroke: "var(--clui-highlight-edge)", strokeWidth: 1 }}
              aria-hidden
            />
          );
        })}
        {xAxis}
        {p.references.map((r, i) => (
          <RefLine key={i} y={y(r.value)} x0={left} x1={right} label={r.label} />
        ))}
        {lines}
        {endLabelEls}
        {active !== null && active < n && (
          <g aria-hidden>
            <line x1={xs[active]} x2={xs[active]} y1={top} y2={bottom} style={{ stroke: "var(--clui-axis)" }} />
            {visible.map((s) => {
              const v = stacked ? stack!.tops[s.key][active] : cols[s.key]?.[active];
              if (v === null || v === undefined) return null;
              return (
                <circle
                  key={s.key}
                  cx={xs[active]}
                  cy={y(v)}
                  r={4.5}
                  style={{ fill: colors[s.key], stroke: "var(--clui-surface)" }}
                  strokeWidth={2}
                />
              );
            })}
          </g>
        )}
        <rect
          x={left}
          y={0}
          width={Math.max(0, right - left + (endLabelWidth ? 0 : 10))}
          height={bottom}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
        />
      </svg>
      {tip}
    </>
  );
}

