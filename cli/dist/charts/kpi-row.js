"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { KpiTile } from "./kpi-tile.js";
import { ChartMessage } from "./core/frame.js";
export function KpiRow({ items, minTileWidth = 200, className, label = "Key metrics" }) {
    if (!Array.isArray(items) || !items.length)
        return (_jsx("section", { className: ["clui", className].filter(Boolean).join(" "), "aria-label": label, children: _jsx(ChartMessage, { issues: [{ level: "error", message: "No data to display." }], height: 96 }) }));
    return (_jsx("section", { className: ["clui clui-kpi-row", className].filter(Boolean).join(" "), style: { "--clui-kpi-min": `${minTileWidth}px` }, "aria-label": label, children: items.map((item, i) => (_jsx(KpiTile, { ...item }, item.id ?? `${i}-${item.label}`))) }));
}
