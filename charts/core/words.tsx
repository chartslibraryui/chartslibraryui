// core/words.tsx · ChartslibraryUI 1.4.0 · MIT License · https://chartslibraryui.com
"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Row } from "./data";
import { setFormatDefaults } from "./format";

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
  // business words
  actual: string;
  forecast: string;
  partial: string;
  plan: string;
  target: string;
  increase: string;
  decrease: string;
  // time & finance
  start: string;
  end: string;
  progress: string;
  today: string;
  open: string;
  close: string;
  volume: string;
}

export const DEFAULT_WORDS: ChartWords = {
  table: "Table",
  chart: "Chart",
  csv: "CSV",
  downloadCsv: "Download data as CSV",
  legend: "Legend",
  show: "Show",
  hide: "Hide",
  note: "Note",
  check: "Check",
  source: "Source",
  value: "Value",
  total: "Total",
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
  actual: "Actual",
  forecast: "Forecast",
  partial: "Partial",
  plan: "Plan",
  target: "Target",
  increase: "Increase",
  decrease: "Decrease",
  start: "Start",
  end: "End",
  progress: "Progress",
  today: "Today",
  open: "Open",
  close: "Close",
  volume: "Volume",
};

/** What a click (or Enter) on a mark reports. `row` is the data row behind the mark when the chart has one. */
export interface ChartSelectEvent {
  /** Position of the mark in the chart's own order (bar, point, cell, slice…). */
  index: number;
  /** The mark's label as shown in the tooltip, when there is one. */
  label?: string;
  row?: Row;
}

interface ChartContextValue {
  labels: ChartWords;
  onSelect?: (e: ChartSelectEvent) => void;
}

const Ctx = createContext<ChartContextValue>({ labels: DEFAULT_WORDS });

/** Translate the charts' own words for everything inside. Nest it, or use a chart's `words` prop, to override. */
export function ChartWordsProvider({ words, children }: { words: Partial<ChartWords>; children: ReactNode }) {
  const parent = useContext(Ctx);
  const value = useMemo(() => ({ ...parent, labels: { ...parent.labels, ...words } }), [parent, words]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * One provider for the whole app: locale and currency for every chart's numbers (unless a chart's `format` says
 * otherwise) and, optionally, translated words.
 *
 *   <ChartsProvider locale="de-DE" currency="EUR">…</ChartsProvider>
 *
 * Use one locale per page: the setting is shared by all charts rendered with it.
 */
export function ChartsProvider({ locale, currency, words, children }: { locale?: string; currency?: string; words?: Partial<ChartWords>; children: ReactNode }) {
  setFormatDefaults({ locale, currency }); // during render, so the first paint (and server rendering) already uses it
  return words ? <ChartWordsProvider words={words}>{children}</ChartWordsProvider> : <>{children}</>;
}

/** Used by ChartFrame: one chart's `words` and `onSelect`, on top of any app-wide provider. */
export function ChartScope({ labels, onSelect, children }: { labels?: Partial<ChartWords>; onSelect?: (e: ChartSelectEvent) => void; children: ReactNode }) {
  const parent = useContext(Ctx);
  const value = useMemo(
    () => ({ labels: labels ? { ...parent.labels, ...labels } : parent.labels, onSelect: onSelect ?? parent.onSelect }),
    [parent, labels, onSelect],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The labels in effect. Pass a chart's own `words` prop when calling it outside ChartFrame's children. */
export function useWords(override?: Partial<ChartWords>): ChartWords {
  const { labels } = useContext(Ctx);
  return useMemo(() => (override ? { ...labels, ...override } : labels), [labels, override]);
}

/** The chart's select handler, if any. */
export function useSelectHandler(): ((e: ChartSelectEvent) => void) | undefined {
  return useContext(Ctx).onSelect;
}
