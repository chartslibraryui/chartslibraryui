"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function HorizontalBarChart({ y, label, sort = "desc", ...props }) {
    return (_jsx(BarsChart, { layout: "single", orientation: "horizontal", summaryName: "Bar chart", sort: sort, ...props, series: [{ key: y, label: label ?? y }] }));
}
