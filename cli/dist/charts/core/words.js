"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useMemo } from "react";
export const DEFAULT_WORDS = {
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
const Ctx = createContext({ labels: DEFAULT_WORDS });
export function ChartWordsProvider({ words, children }) {
    const parent = useContext(Ctx);
    const value = useMemo(() => ({ ...parent, labels: { ...parent.labels, ...words } }), [parent, words]);
    return _jsx(Ctx.Provider, { value: value, children: children });
}
export { ChartsProvider } from "./provider.js";
export function ChartScope({ labels, onSelect, syncId, children, }) {
    const parent = useContext(Ctx);
    const value = useMemo(() => ({
        labels: labels ? { ...parent.labels, ...labels } : parent.labels,
        onSelect: onSelect ?? parent.onSelect,
        syncId: syncId ?? parent.syncId,
    }), [parent, labels, onSelect, syncId]);
    return _jsx(Ctx.Provider, { value: value, children: children });
}
export function useWords(override) {
    const { labels } = useContext(Ctx);
    return useMemo(() => (override ? { ...labels, ...override } : labels), [labels, override]);
}
export function useSyncId() {
    return useContext(Ctx).syncId;
}
export function useSelectHandler() {
    return useContext(Ctx).onSelect;
}
export const partialPeriod = (L) => (L.partial === "Partial" ? "Partial period" : L.partial);
