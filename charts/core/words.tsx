"use client";
// core/words.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Row } from "./data";

/**
 * Words the charts draw themselves (table headers, tooltips, legends, the toolbar). Translate them once for the
 * whole app with <ChartWordsProvider words={…}>, or per chart with the `words` prop. Anything you leave out
 * stays in English. Your own titles, series names and column names are never touched.
 */
export interface ChartWords {
  // toolbar & legend
  table: string;
  chart: string;
  csv: string;
  downloadCsv: string;
  png: string;
  svg: string;
  downloadPng: string;
  downloadSvg: string;
  legend: string;
  /** Legend button tooltip, before the series name. */
  show: string;
  hide: string;
  /** Prefix of data notes under the chart. */
  note: string;
  check: string;
  /** Before the data source in the footer. */
  source: string;
  // values
  value: string;
  total: string;
  net: string;
  subtotal: string;
  change: string;
  share: string;
  count: string;
  median: string;
  mean: string;
  range: string;
  low: string;
  high: string;
  min: string;
  max: string;
  rank: string;
  /** "3 of 12" in ranked charts. */
  of: string;
  other: string;
  noData: string;
  /** Shown (to screen readers) while a chart's `loading` prop is true. */
  loading: string;
  // business words
  actual: string;
  forecast: string;
  partial: string;
  plan: string;
  target: string;
  increase: string;
  decrease: string;
  variance: string;
  favorableVariance: string;
  unfavorableVariance: string;
  // time & finance
  start: string;
  end: string;
  progress: string;
  today: string;
  open: string;
  close: string;
  volume: string;
  // range brush
  rangeStart: string;
  rangeEnd: string;
  resetZoom: string;
  latestData: string;
  back: string;
  /** Legend suffix of a series plotted on the second (right) y axis. */
  rightAxis: string;
  /** Range button that shows the whole series, and the first breadcrumb of a drilldown. */
  all: string;
  /** Label of the range buttons group. */
  zoomTo: string;
  // screen readers and messages
  /** Ends every generated summary and names the keyboard model on the plot. */
  useArrowKeys: string;
  /** Title of the message shown instead of a chart whose data has errors. */
  cannotDraw: string;
  renderingFailed: string;
  /** Under a long table. {shown} and {total} are replaced with numbers. */
  tableTruncated: string;
  /** Name of the scrollable table region. */
  dataTable: string;
  /** Name of the drilldown breadcrumb trail. */
  drilldown: string;
}

export const DEFAULT_WORDS: ChartWords = {
  table: "Table",
  chart: "Chart",
  csv: "CSV",
  downloadCsv: "Download data as CSV",
  png: "PNG",
  svg: "SVG",
  downloadPng: "Download chart as PNG",
  downloadSvg: "Download chart as SVG",
  legend: "Legend",
  show: "Show",
  hide: "Hide",
  note: "Note",
  check: "Check",
  source: "Source",
  value: "Value",
  total: "Total",
  net: "Net",
  subtotal: "Subtotal",
  change: "Change",
  share: "Share",
  count: "Count",
  median: "Median",
  mean: "Mean",
  range: "Range",
  low: "Low",
  high: "High",
  min: "Min",
  max: "Max",
  rank: "Rank",
  of: "of",
  other: "Other",
  noData: "No data",
  loading: "Loading…",
  actual: "Actual",
  forecast: "Forecast",
  partial: "Partial",
  plan: "Plan",
  target: "Target",
  increase: "Increase",
  decrease: "Decrease",
  variance: "Variance",
  favorableVariance: "Favorable variance",
  unfavorableVariance: "Unfavorable variance",
  start: "Start",
  end: "End",
  progress: "Progress",
  today: "Today",
  open: "Open",
  close: "Close",
  volume: "Volume",
  rangeStart: "Range start",
  rangeEnd: "Range end",
  resetZoom: "Reset zoom",
  latestData: "Latest data",
  back: "Back",
  rightAxis: "right axis",
  all: "All",
  zoomTo: "Zoom to",
  useArrowKeys: "Use arrow keys to read values.",
  cannotDraw: "This chart can’t be drawn",
  renderingFailed: "Rendering failed",
  tableTruncated: "Showing the first {shown} of {total} rows. Download the CSV for all of them.",
  dataTable: "Data table",
  drilldown: "Drilldown",
};

/**
 * What a click (or Enter) on a mark reports. `row` is the data row behind the mark when the chart has one,
 * typed like your `data`: `onSelect={(e) => setMonth(e.row?.month)}` needs no cast.
 */
export interface ChartSelectEvent<T = Row> {
  /** Position of the mark in the chart's own order (bar, point, cell, slice…). */
  index: number;
  /** The mark's label as shown in the tooltip, when there is one. */
  label?: string;
  row?: T;
  /** Additional computed values for charts that transform rows before drawing. */
  details?: Row;
}

interface ChartContextValue {
  labels: ChartWords;
  onSelect?: (e: ChartSelectEvent) => void;
  /** Charts with the same syncId share their hover position. */
  syncId?: string;
}

const Ctx = createContext<ChartContextValue>({ labels: DEFAULT_WORDS });

/** Translate the charts' own words for everything inside. Nest it, or use a chart's `words` prop, to override. */
export function ChartWordsProvider({ words, children }: { words: Partial<ChartWords>; children: ReactNode }) {
  const parent = useContext(Ctx);
  const value = useMemo(() => ({ ...parent, labels: { ...parent.labels, ...words } }), [parent, words]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Moved to ./provider (kept here so imports from 1.4 keep working). */
export { ChartsProvider } from "./provider";

/** Used by ChartFrame: one chart's `words` and `onSelect`, on top of any app-wide provider. */
export function ChartScope({
  labels,
  onSelect,
  syncId,
  children,
}: {
  labels?: Partial<ChartWords>;
  onSelect?: (e: ChartSelectEvent) => void;
  syncId?: string;
  children: ReactNode;
}) {
  const parent = useContext(Ctx);
  const value = useMemo(
    () => ({
      labels: labels ? { ...parent.labels, ...labels } : parent.labels,
      onSelect: onSelect ?? parent.onSelect,
      syncId: syncId ?? parent.syncId,
    }),
    [parent, labels, onSelect, syncId],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The labels in effect. Pass a chart's own `words` prop when calling it outside ChartFrame's children. */
export function useWords(override?: Partial<ChartWords>): ChartWords {
  const { labels } = useContext(Ctx);
  return useMemo(() => (override ? { ...labels, ...override } : labels), [labels, override]);
}

/** The hover-sync group of the chart, if any. */
export function useSyncId(): string | undefined {
  return useContext(Ctx).syncId;
}

/** The chart's select handler, if any. */
export function useSelectHandler(): ((e: ChartSelectEvent) => void) | undefined {
  return useContext(Ctx).onSelect;
}

/** "Partial period", or the caller's own word for it. */
export const partialPeriod = (L: Pick<ChartWords, "partial">) => (L.partial === "Partial" ? "Partial period" : L.partial);
