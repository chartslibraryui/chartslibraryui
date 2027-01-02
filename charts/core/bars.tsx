"use client";
// core/bars.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

/**
 * Shared engine for bar and column charts: single, grouped, stacked and 100% stacked, vertical or horizontal.
 * Bars always start at zero. Bars are at most 24px thick, with a rounded data end and a square baseline.
 */

import { useId, useMemo, type PointerEvent } from "react";
import { PatternDefs, patternBackground, patternFill } from "./patterns";
import { AXIS_FONT, AXIS_TITLE_ROOM, AxisLabel, RefBand, RefLine, XGrid, XLabels, YGrid, axisWidth, planXLabels, type LabelMode } from "./axis";
import { PALETTE_SIZE, seriesColors, toneColor, toneOf, type Favorable } from "./color";
import { localizedIssue, checkRows, column, latestRows, liveWindowSize, parseDate, unmatchedNames, type Issue, type Row } from "./data";
import { formatDate, formatValue, labelFormatter, localeOf, tickFormatter, type FormatInput } from "./format";
import {
  ChartFrame,
  ChartTooltip,
  localPoint,
  useActiveIndex,
  useSeriesToggle,
  type Crumb,
  type FrameProps,
  type LegendItem,
  type TooltipRow,
} from "./frame";
import { useDrilldown, type Drilldown } from "./drilldown";
import { barPath } from "./path";
import { bandScale, linearScale, outsideAxis, validAxisDomain, valueDomain } from "./scale";
import { plural, textWidth, truncate } from "./text";
import { normalizeSeries, type Reference, type SeriesInput } from "./series";
import type { ChartWords } from "./words";
import { partialPeriod, useWords } from "./words";
import { useFormat, useLocale } from "./provider";
import { preparePointRanges, rangeTable, rangeTooltip, RangeWhisker, type PointRanges, type PreparedRanges } from "./point-ranges";

export interface BarChartBaseProps<T extends object = Row> extends FrameProps<T> {
  data: T[];
  /** Key of the category label in each row. */
  x: string;
  series: SeriesInput[];
  format?: FormatInput;
  /**
   * Categories to emphasise, e.g. the selected month. With one series the others turn grey; with several
   * series (or colour by sign) the other categories are muted.
   */
  highlight?: string | string[];
  /**
   * Key that `highlight`, `partialFrom` and `forecastFrom` refer to, when `x` holds a display label. E.g.
   * x="label" (shows "Nov") with highlightBy="month" and highlight="2026-11". Default: `x`.
   */
  highlightBy?: string;
  /** Category labels on a crowded axis: "auto" wraps, then rotates, then skips (vertical bars). See LabelMode. */
  labelMode?: LabelMode;
  /** Sort categories by value (single series) or total (stacked). */
  sort?: "none" | "asc" | "desc";
  /** Value labels at bar ends. "auto" shows them when they fit. */
  labels?: boolean | "auto";
  /** First category that is an incomplete period; drawn lighter and marked. */
  partialFrom?: string;
  /** Categories that are forecasts; drawn hollow and marked. */
  forecastFrom?: string;
  references?: Reference[];
  /** Absolute lower and upper row keys by series key, for single or grouped bars. */
  pointRanges?: PointRanges;
  /** Colour bars by sign using `favorable` (diverging bars). */
  colorBySign?: boolean;
  favorable?: Favorable;
  /** Show the legend. Default: on for 2+ series. */
  legend?: boolean;
  /** Max bar thickness in px. */
  maxBarSize?: number;
  /**
   * Click a bar to go one level down: return the rows of the next level (same shape), e.g.
   * `drilldown={(row) => byCountry[row.region]}`. A breadcrumb above the chart goes back up.
   */
  drilldown?: Drilldown<T>;
  /**
   * A texture per series on top of its colour (the first stays solid, then diagonal lines, dots, crosses…), so
   * series stay apart in print, in greyscale and for colour-blind readers. The legend shows the same textures.
   */
  patterns?: boolean;
  /**
   * Plot height in px. Horizontal and diverging bars size themselves from the number of bars (about 34px each)
   * when you leave it out; columns default to 280.
   */
  height?: number;
}

// Keep MCP's first declaration stable.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface BarChartBaseProps<T extends object = Row> {
  /** Keep the latest N incoming rows in the chart, table and CSV. */
  liveWindow?: number;
  /** Fixed value-axis bounds. Null keeps the computed bound. The axis still includes zero. */
  yDomain?: [number | null, number | null];
  /** Title of the value axis, e.g. "USD". Written above the plot, also for horizontal bars. */
  yLabel?: string;
}

export type BarLayout = "single" | "grouped" | "stacked" | "stacked100";

/** Row keys at the low and high ends of a floating bar. */
export interface FloatingBarRange {
  low: string;
  high: string;
}

const GAP = 2;

type BarsProps = BarChartBaseProps & { layout: BarLayout; orientation: "vertical" | "horizontal"; summaryName?: string; showNet?: boolean; floating?: FloatingBarRange };

export function BarsChart({ drilldown, ...props }: BarsProps) {
  const L = useWords(props.words);
  const dd = useDrilldown(props.data, drilldown, L.all);
  if (!drilldown) return <BarsChartInner {...props} />;
  const userSelect = props.onSelect;
  return (
    <BarsChartInner
      {...props}
      data={dd.data}
      crumbs={dd.crumbs}
      onSelect={(e) => {
        userSelect?.(e);
        dd.onSelect?.(e);
      }}
    />
  );
}

function BarsChartInner(props: Omit<BarsProps, "drilldown"> & { crumbs?: Crumb[] }) {
  const L = useWords(props.words);
  const format = useFormat(props.format);
  const {
    data: incoming,
    liveWindow,
    x,
    series: seriesInput,
    format: _format, // eslint-disable-line @typescript-eslint/no-unused-vars
    highlight,
    highlightBy,
    sort = "none",
    labels = "auto",
    partialFrom,
    forecastFrom,
    references = [],
    pointRanges,
    floating,
    yDomain,
    showNet = false,
    colorBySign = false,
    favorable = "up",
    legend,
    maxBarSize = 24,
    patterns = false,
    labelMode = "auto",
    layout,
    orientation,
    summaryName,
    height: heightProp,
    ...frame
  } = props;
  const series = useMemo(() => normalizeSeries(seriesInput), [seriesInput]);
  const keys = series.map((s) => s.key);
  const toggle = useSeriesToggle(keys);
  const visible = series.filter((s) => !toggle.hidden.has(s.key));
  const stacked = layout === "stacked" || layout === "stacked100";

  const liveSize = liveWindowSize(liveWindow);
  const data = useMemo(() => latestRows(incoming, liveSize), [incoming, liveSize]);
  const keySig = keys.join("|");
  const prep = useMemo(() => {
    const issues: Issue[] = checkRows(data, {
      xKey: x, valueKeys: floating ? [] : keys, requireValues: !floating, maxSeries: PALETTE_SIZE, allowMissing: false,
    });
    if (floating && (typeof floating.low !== "string" || typeof floating.high !== "string" || !floating.low || !floating.high))
      issues.push({ level: "error", message: "Floating bars need a low and a high row key." });
    let rows = Array.isArray(data) ? [...data] : [];
    if (layout === "stacked100") {
      const neg = rows.some((r) => keys.some((k) => typeof r?.[k] === "number" && (r[k] as number) < 0));
      if (neg)
        issues.push({ level: "error", message: "100% stacked bars can't show negative values. Use stacked or grouped bars." });
    }
    // order[i]: position in the user's data of drawn row i (partialFrom and forecastFrom follow the data order)
    let order = rows.map((_, i) => i);
    if (sort !== "none") {
      const val = (r: Row) => keys.reduce((a, k) => a + (typeof r?.[k] === "number" ? (r[k] as number) : 0), 0);
      const totals = rows.map(val);
      order = order.sort((a, b) => (sort === "asc" ? totals[a] - totals[b] : totals[b] - totals[a]));
      rows = order.map((i) => rows[i]);
    }
    const cols = Object.fromEntries(keys.map((k) => [k, column(rows, k).values]));
    if (rows.length > 300)
      issues.push({ level: "warning", ...localizedIssue(
        `${rows.length} bars are too many to read (each is a few pixels wide or less). Aggregate the categories, or use a line chart.`,
        `Les ${rows.length} barres sont trop fines pour être lues. Regroupez les catégories ou utilisez une courbe.`,
        `Die ${rows.length} Balken sind zu schmal. Fassen Sie Kategorien zusammen oder verwenden Sie ein Liniendiagramm.`,
      ) });
    const parsed = rows.length >= 16
      ? rows.map((row) => {
          const value = row?.[x];
          return value instanceof Date || (typeof value === "string" && /^\d{4}[-/]\d{2}(?:[-/T ]|$)/.test(value.trim()))
            ? parseDate(value)
            : null;
        })
      : [];
    const dates = parsed.length && parsed.every((t, i): t is number => t !== null && (i === 0 || t >= (parsed[i - 1] ?? Infinity)))
      ? parsed
      : null;
    return { issues, rows, order, cols, dates };
  }, [data, x, keySig, sort, layout, floating]); // eslint-disable-line react-hooks/exhaustive-deps
  const { issues, rows, order, cols, dates } = prep;
  const netOn = showNet && layout === "stacked";
  const { bySeries: ranges, issues: rangeIssues } = useMemo(
    () => preparePointRanges(rows, series, stacked ? undefined : pointRanges),
    [rows, series, stacked, pointRanges],
  );
  const floatingSpec = useMemo(() => preparePointRanges(rows, series, floating ? { [series[0].key]: floating } : undefined),
    [rows, series, floating]);
  const floatingPoints = floatingSpec.bySeries.values().next().value?.points;
  const n = rows.length;
  const cats = rows.map((r) => String(r?.[x] ?? ""));

  const horizontal = orientation === "horizontal";
  const rowSize = layout === "grouped" ? Math.min(maxBarSize, 20) * visible.length + 14 : Math.min(maxBarSize, 22) + 12;
  const height = heightProp ?? (horizontal ? Math.max(120, n * rowSize + 30) + (props.yLabel ? AXIS_TITLE_ROOM : 0) : 280);

  const colors = seriesColors(series);
  const uid = useId().replace(/[^\w-]/g, "");
  const patternId = patterns && !colorBySign ? `clui-pat-${uid}` : null;
  const seriesIndex = Object.fromEntries(series.map((s, i) => [s.key, i]));
  // highlight, partialFrom and forecastFrom name rows by `highlightBy` (default: the x label)
  const ids = highlightBy && highlightBy !== x ? rows.map((r) => String(r?.[highlightBy] ?? "")) : cats;
  const wanted = highlight === undefined ? null : new Set((Array.isArray(highlight) ? highlight : [highlight]).map(String));
  const hl = wanted ? new Set(cats.filter((_, i) => wanted.has(ids[i]))) : null;

  // Positions in the user's data order, so sorting by value doesn't move where the partial or forecast part starts.
  const dataIndex = (name: string | undefined) => {
    if (name === undefined) return -1;
    let first = -1;
    ids.forEach((id, i) => {
      if (id === String(name) && (first < 0 || order[i] < first)) first = order[i];
    });
    return first;
  };
  const partialIndex = dataIndex(partialFrom);
  const forecastIndex = dataIndex(forecastFrom);
  const nameKey = highlightBy ?? x;
  const highlightKey = String(highlight);
  const idsKey = ids.join("|");
  const shownIssues = useMemo(
    () => [
      ...issues,
      ...(liveSize ? [{ level: "note" as const, ...localizedIssue(
        `Live window shows up to ${liveSize} latest rows.`,
        `Fenêtre en direct : jusqu’aux ${liveSize} dernières lignes.`,
        `Live-Fenster: bis zu ${liveSize} aktuelle Zeilen.`,
      ) }] : []),
      ...rangeIssues,
      ...floatingSpec.issues,
      ...(pointRanges && stacked ? [{ level: "warning" as const, ...localizedIssue(
        "Point ranges need single or grouped bars.",
        "Les intervalles nécessitent des barres simples ou groupées.",
        "Wertebereiche erfordern einzelne oder gruppierte Balken.",
      ) }] : []),
      ...(showNet && layout === "stacked100" ? [{ level: "warning" as const, ...localizedIssue(
        "Net markers need a value axis. Turn off 100% normalization to show them.",
        "Les repères nets nécessitent un axe de valeurs. Désactivez la normalisation à 100 % pour les afficher.",
        "Nettomarken benötigen eine Werteachse. Deaktivieren Sie die 100-%-Normierung, um sie anzuzeigen.",
      ) }] : []),
      ...unmatchedNames("highlight", nameKey, highlight, ids),
      ...unmatchedNames("partialFrom", nameKey, partialFrom, ids),
      ...unmatchedNames("forecastFrom", nameKey, forecastFrom, ids),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- highlightKey and idsKey track the names checked by unmatchedNames.
    [issues, liveSize, rangeIssues, floatingSpec, pointRanges, stacked, layout, showNet, nameKey, highlightKey, partialFrom, forecastFrom, idsKey],
  );

  // per category segments
  const visibleSig = visible.map((s) => s.key).join("|");
  const segs = useMemo(() => {
    return rows.map((_, i) => {
      const total = visible.reduce((a, s) => a + Math.max(0, cols[s.key][i] ?? 0), 0);
      let pos = 0;
      let neg = 0;
      return visible.map((s, j) => {
        if (floating) {
          const interval = floatingPoints?.[i]?.interval;
          return interval
            ? { key: s.key, j, v: interval[1] - interval[0], a: interval[0], b: interval[1], raw: interval[1] }
            : { key: s.key, j, v: null, a: 0, b: 0, raw: null };
        }
        let v = cols[s.key][i];
        if (v === null) return { key: s.key, j, v: null as number | null, a: 0, b: 0, raw: null as number | null };
        const raw = v;
        if (layout === "stacked100") v = total === 0 ? 0 : v / total;
        if (!stacked) return { key: s.key, j, v, a: 0, b: v, raw };
        if (v >= 0) {
          const a = pos;
          pos += v;
          return { key: s.key, j, v, a, b: pos, raw };
        }
        const a = neg;
        neg += v;
        return { key: s.key, j, v, a, b: neg, raw };
      });
    });
  }, [rows, cols, visibleSig, layout, floating, floatingPoints]); // eslint-disable-line react-hooks/exhaustive-deps

  const values: number[] = [];
  for (const [i, cat] of segs.entries()) for (const s of cat) {
    if (s.v === null) continue;
    values.push(s.a, s.b);
    const interval = ranges.get(s.key)?.points[i]?.interval;
    if (interval) values.push(interval[0], interval[1]);
  }
  const limits = layout === "stacked100" ? undefined : validAxisDomain(yDomain);
  const fixed: [number | null, number | null] | undefined = limits?.some((bound) => bound !== null) ? [
    limits[0] === null ? null : Math.min(0, limits[0]),
    limits[1] === null ? null : Math.max(0, limits[1]),
  ] : undefined;
  const domainIssues: Issue[] = [];
  if (yDomain && !limits) domainIssues.push({
    level: "warning", ...localizedIssue(
      layout === "stacked100" ? "100% bars use a fixed 0% to 100% scale." : "Use increasing, finite bounds for the value axis.",
      layout === "stacked100" ? "Les barres à 100 % utilisent une échelle fixe de 0 à 100 %." : "Utilisez des limites finies et croissantes pour l’axe des valeurs.",
      layout === "stacked100" ? "100-%-Balken verwenden eine feste Skala von 0 bis 100 %." : "Verwenden Sie endliche, aufsteigende Grenzen für die Werteachse.",
    ),
  });
  if (limits && outsideAxis(0, limits)) domainIssues.push({ level: "note", ...localizedIssue(
    "The value axis was extended to include zero.",
    "L’axe des valeurs a été étendu pour inclure zéro.",
    "Die Werteachse wurde bis null erweitert.",
  ) });
  const clipped = fixed ? segs.reduce((count, cat) => count + cat.filter((s) => s.v !== null && (outsideAxis(s.b, fixed) || (!!floating && outsideAxis(s.a, fixed)))).length, 0) : 0;
  if (clipped) domainIssues.push({ level: "warning", ...localizedIssue(
    `${plural(clipped, "bar value")} outside the fixed value axis ${clipped === 1 ? "is" : "are"} clipped.`,
    `Valeurs de barres tronquées hors de l’axe fixe : ${clipped}.`,
    `Balkenwerte außerhalb der festen Achse wurden abgeschnitten. Anzahl: ${clipped}.`,
  ) });
  const nets = netOn ? segs.map((cat) => netValue(cat.map((s) => s.raw))) : null;
  for (const r of references) {
    values.push(r.value);
    if (r.to !== undefined) values.push(r.to);
  }

  const legendItems: LegendItem[] =
    legend === false || (legend === undefined && series.length < 2)
      ? []
      : series.map((s, i) => ({ key: s.key, label: s.label!, color: colors[s.key], shape: "square", ...(patternId ? { swatch: patternBackground(colors[s.key], i) } : {}) }));
  if (colorBySign && legend !== false && series.length === 1) {
    legendItems.push(
      { key: "__good", label: favorable === "down" ? "Decrease (favorable)" : "Increase (favorable)", color: "var(--clui-good)" },
      { key: "__bad", label: favorable === "down" ? "Increase (unfavorable)" : "Decrease (unfavorable)", color: "var(--clui-bad)" },
    );
  }

  if (netOn && legend !== false) legendItems.push({ key: "__net", label: L.net, color: "var(--clui-ink)", shape: "line", fixed: true });

  const boundsTable = rangeTable(floating ? floatingSpec.bySeries : ranges, L, () => format);
  const fmtTable = (v: unknown) => formatValue(v as number, format, { context: "table" });
  const table = {
    columns: [
      { key: "__x", label: x },
      ...(!floating ? series.map((s) => ({ key: s.key, label: s.label!, align: "right" as const, format: fmtTable })) : []),
      ...boundsTable.columns,
      ...(netOn || (stacked && series.length > 1)
        ? [{ key: "__total", label: netOn ? L.net : L.total, align: "right" as const, format: fmtTable }]
        : []),
    ],
    rows: rows.map((_r, i) => ({
      __x: cats[i],
      ...Object.fromEntries(series.map((s) => [s.key, cols[s.key][i]])),
      __total: netOn ? netValue(series.map((s) => cols[s.key][i])) : series.reduce((a, s) => a + (cols[s.key][i] ?? 0), 0),
      ...boundsTable.cells(i),
    })),
  };

  const summary = (() => {
    if (!n) return "Bar chart with no data.";
    if (floating) return `Floating bars across ${n} categories. Each bar spans its low and high values. Use arrow keys to read values.`;
    const s0 = series[0];
    const share = layout === "stacked100";
    const raw = cols[s0?.key] ?? [];
    // 100% stacked bars compare shares of each category's total, so the summary does too.
    const vals = share
      ? raw.map((v, i) => {
          const t = series.reduce((a, s) => a + Math.max(0, cols[s.key][i] ?? 0), 0);
          return v === null || t === 0 ? null : v / t;
        })
      : raw;
    const fmt = (v: number | null) => (share ? formatValue(v, { kind: "percent", decimals: 0, locale: localeOf(format) }) : formatValue(v, format));
    let maxI = 0;
    let minI = 0;
    vals.forEach((v, i) => {
      if ((v ?? -Infinity) > (vals[maxI] ?? -Infinity)) maxI = i;
      if ((v ?? Infinity) < (vals[minI] ?? Infinity)) minI = i;
    });
    const what = share ? `${s0?.label}'s share` : s0?.label;
    const extremes =
      vals[maxI] === vals[minI]
        ? `${what} is the same in every category (${fmt(vals[maxI])}).`
        : `${what} is highest for ${cats[maxI]} (${fmt(vals[maxI])}) and lowest for ${cats[minI]} (${fmt(vals[minI])}).`;
    return `${summaryName ?? "Bar chart"} of ${series.map((s) => s.label).join(", ")} across ${n} categories. ${extremes}${netOn ? " A marker shows the signed net of the visible series." : ""} Use arrow keys to read values.`;
  })();

  return (
    <ChartFrame issueFormat={format}
      {...frame}
      height={height}
      issues={domainIssues.length ? [...shownIssues, ...domainIssues] : shownIssues}
      table={table}
      summary={props.yLabel ? `${summary} Value axis: ${props.yLabel}.` : summary}
      legend={legendItems}
      legendHidden={toggle.hidden}
      onLegendToggle={series.length > 1 ? toggle.toggle : undefined}
      onLegendHover={(k) => toggle.setFocus(k && !k.startsWith("__") ? k : null)}
    >
      {({ width }) => {
        const p = {
          width,
          height,
          n,
          cats,
          live: !!liveSize,
          dates,
          rows,
          nets,
          ranges,
          floating: floating ? floatingSpec.bySeries.values().next().value : undefined,
          segs,
          values,
          fixed,
          visible,
          colors,
          hl,
          layout,
          stacked,
          format,
          labels,
          partialIndex,
          forecastIndex,
          order,
          references,
          colorBySign,
          favorable,
          maxBarSize,
          labelMode,
          focus: toggle.focus,
          rawCols: cols,
          yLabel: props.yLabel,
          patternId,
          patternColors: series.map((s) => colors[s.key]),
          seriesIndex,
        };
        return horizontal ? <HorizontalPlot {...p} /> : <VerticalPlot {...p} />;
      }}
    </ChartFrame>
  );
}

type Seg = { key: string; j: number; v: number | null; a: number; b: number; raw: number | null };

interface PlotP {
  /** Pattern ids when `patterns` is on, with each series' colour and its stable index (legend order). */
  patternId: string | null;
  patternColors: string[];
  seriesIndex: Record<string, number>;
  width: number;
  height: number;
  n: number;
  cats: string[];
  live: boolean;
  dates: number[] | null;
  nets: (number | null)[] | null;
  ranges: PreparedRanges;
  floating?: ReturnType<PreparedRanges["get"]>;
  rows: Row[];
  segs: Seg[][];
  values: number[];
  fixed?: [number | null, number | null];
  visible: { key: string; label?: string }[];
  colors: Record<string, string>;
  hl: Set<string> | null;
  layout: BarLayout;
  stacked: boolean;
  format?: FormatInput;
  labels: boolean | "auto";
  /** Data-order position of the first partial / forecast row (-1 when unset); compare with `order[i]`, not `i`. */
  partialIndex: number;
  forecastIndex: number;
  /** order[i]: position in the user's data of drawn row i (differs from i when `sort` reorders bars). */
  order: number[];
  references: Reference[];
  colorBySign: boolean;
  favorable: Favorable;
  maxBarSize: number;
  labelMode: LabelMode;
  focus: string | null;
  rawCols: Record<string, (number | null)[]>;
  yLabel?: string;
}

function referenceOverlaps(ref: Reference, fixed: PlotP["fixed"]) {
  const end = ref.to ?? ref.value;
  return !fixed || (Math.max(ref.value, end) >= (fixed[0] ?? -Infinity) && Math.min(ref.value, end) <= (fixed[1] ?? Infinity));
}

function fillFor(p: PlotP, seg: Seg, cat: string) {
  if (p.hl && !p.hl.has(cat) && (p.visible.length === 1 || p.colorBySign)) return "var(--clui-context)";
  if (p.colorBySign) return toneColor(toneOf(seg.raw, p.favorable));
  return (p.patternId && patternFill(p.patternId, p.seriesIndex[seg.key] ?? 0)) || p.colors[seg.key];
}

/** Muted when another series is focused (legend hover) or, with several series, another category is highlighted. */
const isDim = (p: PlotP, s: Seg, cat: string) =>
  (p.focus !== null && p.focus !== s.key) || (!!p.hl && !p.hl.has(cat) && p.visible.length > 1 && !p.colorBySign);

function netValue(parts: (number | null)[]) {
  if (!parts.length || parts.some((v) => v === null)) return null;
  return parts.reduce<number>((sum, v) => sum + (v ?? 0), 0);
}

/** Bars have equal category spacing. Mark the first observation in each UTC period, or evenly spaced days on short spans. */
function calendarLabels(dates: number[], room: number, locale?: string) {
  const first = new Date(dates[0]);
  const last = new Date(dates[dates.length - 1]);
  const monthCount = (last.getUTCFullYear() - first.getUTCFullYear()) * 12 + last.getUTCMonth() - first.getUTCMonth() + 1;
  const year = monthCount > Math.max(12, room / 45);
  const labels: { i: number; text: string }[] = [];
  let previous = "";
  dates.forEach((time, i) => {
    const d = new Date(time);
    const period = year ? String(d.getUTCFullYear()) : d.getUTCFullYear() + "-" + d.getUTCMonth();
    if (period === previous) return;
    previous = period;
    labels.push({ i, text: formatDate(time, year ? "year" : "month", "short", locale) });
  });
  if (labels.length > 2) return labels;
  // A few weeks of bars: month names alone would hide which day is which. Several bars a day keep their own labels.
  if (dates.some((time, i) => i > 0 && Math.floor(time / 864e5) === Math.floor(dates[i - 1] / 864e5))) return null;
  const every = Math.max(1, Math.ceil((dates.length * 52) / Math.max(52, room)));
  return dates.flatMap((time, i) => (i % every ? [] : [{ i, text: formatDate(time, "day", "short", locale) }]));
}

function NetMarker({ x, y, half, horizontal }: { x: number; y: number; half: number; horizontal?: boolean }) {
  const line = { x1: x - (horizontal ? 0 : half), x2: x + (horizontal ? 0 : half), y1: y - (horizontal ? half : 0), y2: y + (horizontal ? half : 0) };
  return <g className="clui-net-mark" aria-hidden>
    <line {...line} style={{ stroke: "var(--clui-surface)" }} strokeWidth={4} />
    <line {...line} style={{ stroke: "var(--clui-ink)" }} strokeWidth={2} />
  </g>;
}

function tooltipFor(p: PlotP, i: number, L: ChartWords) {
  const rows: TooltipRow[] = p.floating ? rangeTooltip(p.floating, i, L, p.format) : p.segs[i].map((s) => ({
    label: p.visible[s.j].label ?? s.key,
    value: formatValue(s.raw, p.format, { context: "tooltip" }),
    note:
      p.layout === "stacked100" && s.v !== null ? `(${formatValue(s.v, { kind: "percent", decimals: 0, locale: localeOf(p.format) })})` : undefined,
    color: fillFor(p, s, p.cats[i]),
    shape: "square",
  }));
  if (p.stacked && (p.nets || p.visible.length > 1)) {
    rows.reverse();
    rows.push({
      label: p.nets ? L.net : L.total,
      value: formatValue(
        p.nets ? p.nets[i] : p.segs[i].reduce((a, s) => a + (s.raw ?? 0), 0),
        p.format,
        { context: "tooltip" },
      ),
      strong: true,
    });
  }
  for (const s of p.visible) rows.push(...rangeTooltip(p.ranges.get(s.key), i, L, p.format));
  const tags = [
    p.partialIndex >= 0 && p.order[i] >= p.partialIndex ? partialPeriod(L) : null,
    p.forecastIndex >= 0 && p.order[i] >= p.forecastIndex ? L.forecast : null,
  ].filter(Boolean);
  return { title: p.cats[i], rows, footer: tags.length ? tags.join(" · ") : undefined };
}

/** One label formatter per plot so every bar label shares a magnitude. */
function labelFmt(p: PlotP) {
  return labelFormatter(p.format, p.segs.map((cat) => cat.reduce((a, s) => a + (s.raw ?? 0), 0)));
}

function markStyle(p: PlotP, i: number, fill: string) {
  const forecast = p.forecastIndex >= 0 && p.order[i] >= p.forecastIndex;
  const partial = p.partialIndex >= 0 && p.order[i] >= p.partialIndex;
  if (forecast) return { fill: "transparent", stroke: fill, strokeWidth: 1.5, strokeDasharray: "3 2" };
  if (partial) return { fill, opacity: 0.45 };
  return { fill };
}

function VerticalPlot(p: PlotP) {
  const L = useWords();
  const locale = useLocale(p.format);
  const fmtLabel = labelFmt(p);
  const { width, height, n, cats } = p;
  const { active, setActive, keyProps } = useActiveIndex(n, { pointKeys: cats, describe: (i) => ({ label: cats[i], row: p.rows[i] }) });
  const tickCount = Math.max(2, Math.min(6, Math.floor(height / 50)));
  const { domain, ticks } = valueDomain(p.values, {
    includeZero: true,
    ticks: tickCount,
    domain: p.layout === "stacked100" ? [0, 1] : p.fixed,
    ensureSpan: !!p.fixed,
  });
  const yFmt = p.layout === "stacked100" ? { kind: "percent" as const, decimals: 0 } : p.format;
  const fmtTick = tickFormatter(yFmt, ticks);
  const left = axisWidth(ticks.map(fmtTick));
  const right = width - 8;
  const hasMarkerRow = p.partialIndex >= 0 || p.forecastIndex >= 0;
  const top = (hasMarkerRow ? 22 : 16) + (p.yLabel ? AXIS_TITLE_ROOM : 0);
  const step = (right - left) / Math.max(1, n);
  const calendar = p.dates ? calendarLabels(p.dates, right - left, locale) : null;
  const plan = calendar ? undefined : planXLabels(cats, ((right - left) / Math.max(1, n + 0.15)), p.labelMode);
  const bottom = height - 24 - (plan?.extra ?? 0);
  const y = linearScale(domain, [bottom, top]);
  const markY = (value: number) => y(p.fixed ? Math.min(domain[1], Math.max(domain[0], value)) : value);
  const padding = calendar ? Math.min(0.3, Math.max(0.06, step / 40)) : 0.3;
  const band = bandScale(n, [left, right], { paddingInner: padding, paddingOuter: padding / 2 });
  const groups = Math.max(1, p.layout === "grouped" ? p.visible.length : 1);
  const gap = calendar ? Math.min(GAP, band.bandwidth / groups / 4) : GAP;
  const groupW = Math.min(band.bandwidth, p.maxBarSize * groups + gap * (groups - 1));
  const barW = Math.max(calendar ? 0 : 1, (groupW - gap * (groups - 1)) / groups);
  const zeroY = y(0);

  const mixedSigns = p.stacked && p.segs.some((cat) => cat.some((s) => (s.v ?? 0) < 0) && cat.some((s) => (s.v ?? 0) > 0));
  const labelFits = !p.floating && (
    p.labels === true ||
    (p.labels === "auto" &&
      p.layout !== "grouped" &&
      p.layout !== "stacked100" &&
      !mixedSigns &&
      n <= 16 &&
      cats.every((_, i) => {
        const total = p.segs[i].reduce((a, s) => a + (s.raw ?? 0), 0);
        return textWidth(fmtLabel(total), 10.5) <= band.step - 4;
      })));

  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).x + left));

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label={`${L.chart}. ${L.useArrowKeys}`} {...keyProps}>
        {p.patternId && <PatternDefs id={p.patternId} colors={p.patternColors} />}
        <YGrid ticks={ticks} y={y} x0={left} x1={right} format={fmtTick} />
        {p.yLabel && <AxisLabel text={p.yLabel} maxWidth={width} />}
        <XLabels
          positions={calendar ? calendar.map(({ i }) => band(i) + band.bandwidth / 2) : cats.map((_, i) => band(i) + band.bandwidth / 2)}
          labels={calendar ? calendar.map(({ text }) => text) : cats}
          y={bottom + 17}
          plan={plan}
          maxLabelWidth={calendar ? 120 : Math.max(40, band.step * 3)}
          ticks={!!calendar}
          tickTop={bottom}
          anchorEnds
          x0={left - 8}
          x1={width}
        />
        {hasMarkerRow &&
          (
            <text x={right} y={p.yLabel ? 11 + AXIS_TITLE_ROOM : 11} textAnchor="end" className="clui-annot">
              {[p.partialIndex >= 0 && p.partialIndex !== p.forecastIndex && `${partialPeriod(L)} (faded)`, p.forecastIndex >= 0 && `${L.forecast} (outlined)`].filter(Boolean).join(" · ")}
            </text>
          )}
        {active !== null && (
          <rect x={band(active) - (band.step - band.bandwidth) / 2} y={top} width={band.step} height={bottom - top} style={{ fill: "var(--clui-grid)", opacity: 0.6 }} />
        )}
        {p.segs.map((cat, i) => {
          const cx = band(i) + (band.bandwidth - groupW) / 2;
          const outer = (s: Seg) => {
            if (!p.stacked) return true;
            const sameSide = cat.filter((o) => o.v !== null && o.v !== 0 && Math.sign(o.v) === Math.sign(s.v ?? 0));
            return sameSide[sameSide.length - 1] === s;
          };
          return (
            <g key={i}>
              {cat.map((s) => {
                if (s.v === null || (s.a === s.b && !p.floating && !p.ranges.get(s.key)?.points[i]?.interval)) return null;
                const bx = p.layout === "grouped" ? cx + s.j * (barW + gap) : cx;
                const w = p.layout === "grouped" ? barW : groupW;
                const ya = markY(s.a);
                const yb = markY(s.b);
                if (p.fixed && (s.a !== s.b || outsideAxis(s.a, p.fixed)) && ya === yb) return null;
                const up = s.b > s.a || (s.b === s.a && s.v >= 0);
                const isOuter = outer(s);
                // 2px surface gap between stacked segments
                const gapA = p.stacked && s.a !== 0 ? GAP / 2 : 0;
                const gapB = p.stacked && !isOuter ? GAP / 2 : 0;
                let y0 = Math.min(ya, yb);
                let h = Math.abs(yb - ya);
                if (up) {
                  y0 += gapB;
                  h -= gapA + gapB;
                } else {
                  y0 += gapA;
                  h -= gapA + gapB;
                }
                h = Math.max(h, s.v !== 0 ? 1 : 0);
                const fill = fillFor(p, s, cats[i]);
                const style = markStyle(p, i, fill);
                const bounds = p.ranges.get(s.key)?.points[i]?.interval;
                const d = isOuter ? barPath(bx, y0, w, h, 4, up ? "up" : "down") : `M${bx},${y0}h${w}v${h}h${-w}Z`;
                const dim = isDim(p, s, cats[i]);
                return (
                  <g key={s.key}>
                    {p.floating
                      ? <rect data-clui-floating-bar x={bx} y={y0} width={w} height={Math.max(1, h)} rx={Math.min(4, h / 2)} style={style}
                          className={`clui-mark${dim ? " clui-dim" : ""}`} />
                      : s.a !== s.b && <path d={d} style={style} className={`clui-mark${dim ? " clui-dim" : ""}`} />}
                    {p.layout === "grouped" && p.labels === true && s.a !== s.b && !outsideAxis(s.b, p.fixed) && (
                      <text
                        x={bx + w / 2}
                        y={Math.min(bottom - 4, Math.max(top + 9, yb + (up ? -5 : 13)))}
                        textAnchor="middle"
                        className="clui-label clui-halo"
                      >
                        {fmtLabel(s.raw ?? 0)}
                      </text>
                    )}
                    {bounds && <RangeWhisker center={bx + w / 2} a={markY(bounds[0])} b={markY(bounds[1])} cap={Math.min(5, w / 2)} />}
                  </g>
                );
              })}
              {p.layout !== "grouped" && labelFits &&
                (() => {
                  const total = cat.reduce((a, s) => a + (s.raw ?? 0), 0);
                  if (cat.every((s) => s.v === null) || cat.some((s) => outsideAxis(s.b, p.fixed))) return null;
                  const end = p.stacked ? (total >= 0 ? Math.max(0, ...cat.map((s) => s.b)) : Math.min(0, ...cat.map((s) => s.b))) : total;
                  const ly = total >= 0 ? y(end) - 5 : y(end) + 13;
                  return (
                    <text x={band(i) + band.bandwidth / 2} y={ly} textAnchor="middle" className="clui-label">
                      {fmtLabel(total)}
                    </text>
                  );
                })()}
            </g>
          );
        })}
        <line x1={left} x2={right} y1={Math.round(zeroY) + 0.5} y2={Math.round(zeroY) + 0.5} style={{ stroke: "var(--clui-axis)" }} />
        {p.nets?.map((net, i) => net === null || outsideAxis(net, p.fixed) ? null : <NetMarker key={i} x={band(i) + band.bandwidth / 2} y={y(net)} half={Math.min(8, groupW / 2)} />)}
        {p.references.filter((r) => referenceOverlaps(r, p.fixed)).map((r, i) => (
          r.to !== undefined ? (
            <RefBand key={i} y0={markY(r.value)} y1={markY(r.to)} x0={left} x1={right} label={r.label} />
          ) : (
            <RefLine key={i} y={y(r.value)} x0={left} x1={right} label={r.label} />
          )
        ))}
        <rect
          x={left}
          y={0}
          width={Math.max(0, right - left)}
          height={bottom}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={(e) => { if (e.pointerType !== "touch" || (!p.floating && !p.fixed)) setActive(null); }}
        />
      </svg>
      {active !== null && (
        <ChartTooltip row={p.rows[active]} announcementKey={p.live ? cats[active] : undefined}
          x={band(active) + band.bandwidth / 2}
          y={markY(p.floating ? p.segs[active][0]?.b ?? 0 : Math.max(0, ...p.segs[active].map((s) => s.b)))}
          width={width}
          height={height}
          data={tooltipFor(p, active, L)}
        />
      )}
    </>
  );
}

function HorizontalPlot(p: PlotP) {
  const L = useWords();
  const locale = useLocale(p.format);
  const fmtLabel = labelFmt(p);
  const { width, height, n, cats } = p;
  const { active, setActive, keyProps } = useActiveIndex(n, { pointKeys: cats, describe: (i) => ({ label: cats[i], row: p.rows[i] }) });
  // the label column takes what the longest label needs, up to half a narrow chart (a little less on wide ones)
  const calendar = p.dates ? calendarLabels(p.dates, height, locale) : null;
  const labels = calendar ? calendar.map(({ text }) => text) : cats;
  const labelWidth = labels.reduce((w, c) => Math.max(w, textWidth(c, AXIS_FONT)), 20);
  const labelCol = Math.min(labelWidth + 16, Math.max(96, width * (width < 560 ? 0.5 : 0.42)));
  const left = labelCol;
  const hasNeg = p.values.some((v) => v < 0);
  const showAxis = !!p.floating || !!p.fixed || p.labels === false || p.layout === "grouped" || p.layout === "stacked100" || p.ranges.size > 0;
  const groupedLabels = p.layout === "grouped" && p.labels === true;
  // On a very narrow chart the bars come first: without at least 40 px for them, leave the room for labels out.
  const wanted = (showAxis && !groupedLabels ? 10 : 56) + (hasNeg && (!showAxis || groupedLabels) ? 52 : 0);
  const tight = width - left - wanted < 40;
  const right = Math.max(left + 1, width - (tight ? 4 : showAxis && !groupedLabels ? 10 : 56));
  const top = 4 + (p.yLabel ? AXIS_TITLE_ROOM : 0);
  const bottom = showAxis ? height - 22 : height - 4;
  const tickCount = Math.max(2, Math.min(6, Math.floor((right - left) / 90)));
  const { domain, ticks } = valueDomain(p.values, {
    includeZero: true,
    ticks: tickCount,
    domain: p.layout === "stacked100" ? [0, 1] : p.fixed,
    ensureSpan: !!p.fixed,
  });
  const xFmt = p.layout === "stacked100" ? { kind: "percent" as const, decimals: 0 } : p.format;
  const fmtTick = tickFormatter(xFmt, ticks);
  // with negative values, leave room for labels on the left of negative bars
  const negRoom = hasNeg && !tight && (!showAxis || groupedLabels) ? 52 : 0;
  const xs = linearScale(domain, [left + negRoom, right]);
  const markX = (value: number) => xs(p.fixed ? Math.min(domain[1], Math.max(domain[0], value)) : value);
  const padding = calendar ? Math.min(0.3, Math.max(0.06, (bottom - top) / Math.max(1, n) / 40)) : 0.3;
  const band = bandScale(n, [top, bottom], { paddingInner: padding, paddingOuter: 0.1 });
  const groups = Math.max(1, p.layout === "grouped" ? p.visible.length : 1);
  const gap = calendar ? Math.min(GAP, band.bandwidth / groups / 4) : GAP;
  const groupH = Math.min(band.bandwidth, p.maxBarSize * groups + gap * (groups - 1));
  const barH = Math.max(calendar ? 0 : 1, (groupH - gap * (groups - 1)) / groups);
  const labelRows = calendar
    ? calendar.reduce<{ i: number; text: string }[]>((kept, label) => {
        if (!kept.length || (label.i - kept[kept.length - 1].i) * band.step >= AXIS_FONT + 4) kept.push(label);
        return kept;
      }, [])
    : cats.map((text, i) => ({ i, text }));
  const zeroX = xs(0);
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).y));

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label={`${L.chart}. ${L.useArrowKeys}`} {...keyProps}>
        {p.patternId && <PatternDefs id={p.patternId} colors={p.patternColors} />}
        {p.yLabel && <AxisLabel text={p.yLabel} x={left} maxWidth={width - left} />}
        {showAxis && <XGrid ticks={ticks} x={xs} y0={top} y1={bottom} format={fmtTick} />}
        {active !== null && (
          <rect x={0} y={band(active) - (band.step - band.bandwidth) / 2} width={width} height={band.step} style={{ fill: "var(--clui-grid)", opacity: 0.6 }} />
        )}
        {labelRows.map(({ i, text }) => (
          <text key={i} x={left - 10} y={band(i) + band.bandwidth / 2} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
            {truncate(text, left - 14, AXIS_FONT)}
            <title>{text}</title>
          </text>
        ))}
        {p.segs.map((cat, i) => {
          const cy = band(i) + (band.bandwidth - groupH) / 2;
          const outer = (s: Seg) => {
            if (!p.stacked) return true;
            const same = cat.filter((o) => o.v !== null && o.v !== 0 && Math.sign(o.v) === Math.sign(s.v ?? 0));
            return same[same.length - 1] === s;
          };
          const total = cat.reduce((a, s) => a + (s.raw ?? 0), 0);
          const endVal = p.stacked ? (total >= 0 ? Math.max(0, ...cat.map((s) => s.b)) : Math.min(0, ...cat.map((s) => s.b))) : total;
          return (
            <g key={i}>
              {cat.map((s) => {
                if (s.v === null || (s.a === s.b && !p.floating && !p.ranges.get(s.key)?.points[i]?.interval)) return null;
                const by = p.layout === "grouped" ? cy + s.j * (barH + gap) : cy;
                const h = p.layout === "grouped" ? barH : groupH;
                const xa = markX(s.a);
                const xb = markX(s.b);
                if (p.fixed && (s.a !== s.b || outsideAxis(s.a, p.fixed)) && xa === xb) return null;
                const rightward = s.b >= s.a;
                const isOuter = outer(s);
                const gapA = p.stacked && s.a !== 0 ? GAP / 2 : 0;
                const gapB = p.stacked && !isOuter ? GAP / 2 : 0;
                let x0 = Math.min(xa, xb);
                let w = Math.abs(xb - xa);
                if (rightward) {
                  x0 += gapA;
                  w -= gapA + gapB;
                } else {
                  x0 += gapB;
                  w -= gapA + gapB;
                }
                w = Math.max(w, 1);
                const fill = fillFor(p, s, cats[i]);
                const bounds = p.ranges.get(s.key)?.points[i]?.interval;
                const d = isOuter ? barPath(x0, by, w, h, 4, rightward ? "right" : "left") : `M${x0},${by}h${w}v${h}h${-w}Z`;
                const dim = isDim(p, s, cats[i]);
                return (
                  <g key={s.key}>
                    {p.floating
                      ? <rect data-clui-floating-bar x={x0} y={by} width={w} height={h} rx={Math.min(4, w / 2)} style={markStyle(p, i, fill)}
                          className={`clui-mark${dim ? " clui-dim" : ""}`} />
                      : s.a !== s.b && <path d={d} style={markStyle(p, i, fill)} className={`clui-mark${dim ? " clui-dim" : ""}`} />}
                    {bounds && <RangeWhisker horizontal center={by + h / 2} a={markX(bounds[0])} b={markX(bounds[1])} cap={Math.min(5, h / 2)} />}
                    {groupedLabels && s.a !== s.b && !outsideAxis(s.b, p.fixed) && (
                      <text x={xb + (rightward ? 6 : -6)} y={by + h / 2} dy="0.32em"
                        textAnchor={rightward ? "start" : "end"} className="clui-label">
                        {fmtLabel(s.raw ?? 0)}
                      </text>
                    )}
                  </g>
                );
              })}
              {!showAxis && cat.some((s) => s.v !== null) && (
                <text
                  x={endVal >= 0 ? xs(endVal) + 6 : xs(endVal) - 6}
                  y={band(i) + band.bandwidth / 2}
                  dy="0.32em"
                  textAnchor={endVal >= 0 ? "start" : "end"}
                  className="clui-label"
                >
                  {fmtLabel(total)}
                </text>
              )}
            </g>
          );
        })}
        <line x1={Math.round(zeroX) + 0.5} x2={Math.round(zeroX) + 0.5} y1={top} y2={bottom} style={{ stroke: "var(--clui-axis)" }} />
        {p.nets?.map((net, i) => net === null || outsideAxis(net, p.fixed) ? null : <NetMarker horizontal key={i} x={xs(net)} y={band(i) + band.bandwidth / 2} half={Math.min(8, groupH / 2)} />)}
        {p.references.filter((r) => referenceOverlaps(r, p.fixed)).map((r, i) => (
          <g key={i} aria-hidden>
            {r.to !== undefined && (
              <rect
                x={Math.min(markX(r.value), markX(r.to))}
                y={top}
                width={Math.abs(markX(r.to) - markX(r.value))}
                height={bottom - top}
                style={{ fill: "var(--clui-ink-2)", opacity: 0.08 }}
              />
            )}
            <line x1={markX(r.value)} x2={markX(r.value)} y1={top} y2={bottom} style={{ stroke: "var(--clui-ink-2)" }} strokeDasharray="4 3" />
            {r.label && (
              <text x={markX(r.value) + 4} y={bottom - 4} className="clui-annot clui-halo">
                {r.label}
              </text>
            )}
          </g>
        ))}
        <rect x={0} y={top} width={width} height={bottom - top} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={(e) => { if (e.pointerType !== "touch" || (!p.floating && !p.fixed)) setActive(null); }} />
      </svg>
      {active !== null && (
        <ChartTooltip row={p.rows[active]} announcementKey={p.live ? cats[active] : undefined}
          x={p.floating ? markX(p.segs[active][0]?.b ?? 0) : Math.min(right, xs(Math.max(0, ...p.segs[active].map((s) => s.b))))}
          y={band(active) + band.bandwidth / 2}
          width={width}
          height={height}
          data={tooltipFor(p, active, L)}
        />
      )}
    </>
  );
}
