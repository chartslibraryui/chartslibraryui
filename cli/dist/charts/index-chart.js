"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from "react";
import { SeriesChart, normalizeSeries } from "./core/series.js";
import { localizedIssue } from "./core/data.js";
import { ChartMessage } from "./core/frame.js";
export function IndexChart({ base, data, series, x, references = [], ...props }) {
    const defs = normalizeSeries(series);
    const keyList = defs.map((d) => d.key).join("|");
    const { rows, issues, usable } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { rows: [], issues, usable: new Set() };
        const bi = base === undefined ? 0 : data.findIndex((r) => String(r?.[x]) === String(base));
        if (bi < 0) {
            issues.push({ level: "error", message: `Base period "${base}" is not in the data.` });
            return { rows: [], issues, usable: new Set() };
        }
        const baseRow = data[bi];
        const usable = new Set();
        for (const s of defs) {
            const b = baseRow?.[s.key];
            if (typeof b === "number" && Number.isFinite(b) && b > 0)
                usable.add(s.key);
            else
                issues.push({
                    level: "warning",
                    ...localizedIssue(`"${s.label}" is left out: its base-period value (${String(baseRow?.[x])}) is ${typeof b === "number" && Number.isFinite(b) ? (b === 0 ? "zero" : "negative") : "missing"}, so it can't be indexed to 100.`, `« ${s.label} » est ignorée. La valeur de référence (${String(baseRow?.[x])}) est absente, nulle ou négative. L’indexation à 100 exige une valeur positive.`, `„${s.label}“ wurde ausgelassen. Der Basiswert (${String(baseRow?.[x])}) fehlt, ist null oder negativ. Für den Index 100 ist ein positiver Basiswert nötig.`),
                });
        }
        if (!usable.size) {
            issues.push({ level: "error", message: `No series has a positive value at the base period (${String(baseRow?.[x])}), so nothing can be indexed.` });
            return { rows: [], issues, usable };
        }
        const rows = data.map((r) => {
            const out = { [x]: r?.[x] };
            for (const s of defs) {
                if (!usable.has(s.key))
                    continue;
                const v = r?.[s.key];
                const b = baseRow[s.key];
                out[s.key] = typeof v === "number" && Number.isFinite(v) ? (v / b) * 100 : null;
            }
            return out;
        });
        return { rows, issues, usable };
    }, [data, base, x, keyList]);
    const sourceRows = useMemo(() => new Map(rows.map((row, i) => [row, data[i]])), [rows, data]);
    const onSelect = props.onSelect;
    if (issues.some((i) => i.level === "error"))
        return (_jsxs("figure", { className: "clui", children: [props.title && _jsx("h3", { className: "clui-title", children: props.title }), _jsx(ChartMessage, { issues: issues, height: props.height ?? 280 })] }));
    return (_jsx(SeriesChart, { kind: "line", summaryName: "index", ...props, data: rows, onSelect: onSelect ? (event) => onSelect({
            ...event,
            row: event.row && sourceRows.get(event.row),
            details: event.row,
        }) : undefined, x: x, series: defs.filter((d) => usable.has(d.key)), extraIssues: issues, format: { kind: "number", decimals: 0 }, zero: false, references: [{ value: 100, label: "Base = 100" }, ...references] }));
}
