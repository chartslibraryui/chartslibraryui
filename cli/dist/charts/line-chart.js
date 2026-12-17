"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { SeriesChart } from "./core/series.js";
export function LineChart(props) {
    return _jsx(SeriesChart, { kind: "line", summaryName: "line", ...props });
}
