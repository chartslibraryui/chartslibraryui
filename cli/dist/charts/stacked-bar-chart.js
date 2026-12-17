"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function StackedBarChart({ orientation = "vertical", normalize, ...props }) {
    return (_jsx(BarsChart, { layout: normalize ? "stacked100" : "stacked", orientation: orientation, summaryName: normalize ? "100% stacked bar chart" : "Stacked bar chart", ...props }));
}
