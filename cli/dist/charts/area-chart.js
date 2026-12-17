"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { SeriesChart } from "./core/series.js";
export function AreaChart(props) {
    return _jsx(SeriesChart, { kind: "area", summaryName: "area", curve: "monotone", ...props, zero: true });
}
