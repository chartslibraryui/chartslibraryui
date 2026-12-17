"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function HorizontalBarChart({ y, floating, label, sort = "desc", ...props }) {
    const key = floating?.high ?? y ?? "";
    return (_jsx(BarsChart, { layout: "single", orientation: "horizontal", summaryName: "Bar chart", sort: sort, ...props, floating: floating, series: [{ key, label: label ?? (floating ? "Range" : key) }] }));
}
