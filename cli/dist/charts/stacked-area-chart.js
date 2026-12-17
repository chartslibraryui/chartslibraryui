"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { SeriesChart } from "./core/series.js";
export function StackedAreaChart({ normalize, ...props }) {
    return (_jsx(SeriesChart, { kind: normalize ? "stacked100" : "stacked", summaryName: normalize ? "100% stacked area" : "stacked area", endLabels: false, ...props, zero: true }));
}
