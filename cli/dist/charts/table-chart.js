"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { arrowGlyph, toneOf, toneText, toneWord } from "./core/color.js";
import { downloadCSV } from "./core/frame.js";
import { applyFormatDefaults, formatValue } from "./core/format.js";
import { useChartsConfig } from "./core/provider.js";
import { Sparkline } from "./sparkline.js";
const VIRTUAL_FROM = 120;
export function TableChart({ data, columns: columnsIn, title, subtitle, source, sortBy, totals, className, style, csv = true, search = false, pageSize, maxHeight, onSelect, }) {
    const cfg = useChartsConfig();
    const columns = useMemo(() => columnsIn.map((c) => ({ ...c, format: applyFormatDefaults(c.format, cfg) })), [columnsIn, cfg]);
    const [sort, setSort] = useState(sortBy ?? null);
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(0);
    const indexed = useMemo(() => (Array.isArray(data) ? data.map((row, index) => ({ row, index })) : []), [data]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q)
            return indexed;
        const searched = columns.filter((c) => c.type !== "sparkline");
        return indexed.filter(({ row }) => searched.some(({ key: k, format }) => {
            const v = row?.[k];
            if (v === null || v === undefined)
                return false;
            return String(v).toLowerCase().includes(q) || (typeof v === "number" && formatValue(v, format, { context: "table" }).toLowerCase().includes(q));
        }));
    }, [indexed, query, columns]);
    const sorted = useMemo(() => {
        if (!sort)
            return filtered;
        const empty = (v) => v === null || v === undefined || v === "" || (typeof v === "number" && !Number.isFinite(v));
        return [...filtered].sort((a, b) => {
            const av = a.row?.[sort.key];
            const bv = b.row?.[sort.key];
            if (empty(av) || empty(bv))
                return empty(av) === empty(bv) ? 0 : empty(av) ? 1 : -1;
            const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
            return sort.dir === "asc" ? cmp : -cmp;
        });
    }, [filtered, sort]);
    const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
    const pageNow = Math.min(page, pages - 1);
    const visibleRows = pageSize ? sorted.slice(pageNow * pageSize, (pageNow + 1) * pageSize) : sorted;
    const rows = useMemo(() => sorted.map((r) => r.row), [sorted]);
    const wrapRef = useRef(null);
    const [scrollTop, setScrollTop] = useState(0);
    const [rowH, setRowH] = useState(33);
    const virtual = !!maxHeight && !pageSize && visibleRows.length > VIRTUAL_FROM;
    useLayoutEffect(() => {
        if (!virtual)
            return;
        const tr = wrapRef.current?.querySelector("tbody tr:not([data-spacer])");
        const h = tr?.getBoundingClientRect().height;
        if (h && Math.abs(h - rowH) > 0.5)
            setRowH(h);
    }, [virtual, rowH, visibleRows.length]);
    const first = virtual ? Math.max(0, Math.floor(scrollTop / rowH) - 10) : 0;
    const count = virtual ? Math.ceil((maxHeight ?? 0) / rowH) + 20 : visibleRows.length;
    const drawn = visibleRows.slice(first, first + count);
    const padTop = virtual ? first * rowH : 0;
    const padBottom = virtual ? Math.max(0, (visibleRows.length - first - drawn.length) * rowH) : 0;
    const maxes = useMemo(() => {
        const m = {};
        for (const c of columns) {
            if (c.type !== "bar")
                continue;
            let max = 0;
            for (const { row } of indexed) {
                const value = row?.[c.key];
                if (typeof value === "number")
                    max = Math.max(max, Math.abs(value));
            }
            m[c.key] = max;
        }
        return m;
    }, [columns, indexed]);
    if (!Array.isArray(data) || !data.length)
        return (_jsxs("figure", { className: ["clui", className].filter(Boolean).join(" "), style: style, children: [title && _jsx("h3", { className: "clui-title", children: title }), _jsx("div", { className: "clui-message", style: { minHeight: 120 }, role: "alert", children: _jsx("div", { className: "clui-message-title", children: "No data to display" }) })] }));
    const header = (c) => {
        const sortable = c.sortable ?? c.type !== "sparkline";
        const dir = sort?.key === c.key ? sort.dir : null;
        const align = c.type && c.type !== "text" ? "right" : "left";
        return (_jsx("th", { scope: "col", "data-align": align, style: { width: c.width }, "aria-sort": dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined, children: sortable ? (_jsxs("button", { type: "button", onClick: () => {
                    setPage(0);
                    setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === "desc" ? "asc" : "desc" } : { key: c.key, dir: "desc" }));
                }, style: { font: "inherit", color: "inherit", background: "none", border: 0, padding: 0, cursor: "pointer" }, children: [c.label, _jsx("span", { "aria-hidden": true, style: { opacity: dir ? 1 : 0.9, marginLeft: 4 }, children: dir === "asc" ? "↑" : dir === "desc" ? "↓" : "↕" })] })) : (c.label) }, c.key));
    };
    const cell = (c, r, isTotal = false) => {
        const v = r?.[c.key];
        switch (c.type) {
            case "number":
                return formatValue(v, c.format, { context: "table" });
            case "bar": {
                const num = typeof v === "number" ? v : null;
                const share = num !== null && maxes[c.key] ? Math.abs(num) / maxes[c.key] : 0;
                return (_jsxs("span", { style: { display: "inline-flex", alignItems: "center", gap: 8, justifyContent: "flex-end", width: "100%" }, children: [_jsx("span", { children: formatValue(num, c.format, { context: "table" }) }), !isTotal && (_jsx("span", { "aria-hidden": true, style: { width: 80, height: 8, background: "var(--clui-grid)", borderRadius: 2, flexShrink: 0, overflow: "hidden" }, children: _jsx("span", { style: { display: "block", height: "100%", width: `${share * 100}%`, background: num !== null && num < 0 ? "var(--clui-context)" : "var(--clui-s1)", borderRadius: 2 } }) }))] }));
            }
            case "delta": {
                const num = typeof v === "number" ? v : null;
                const tone = toneOf(num, c.favorable ?? "up");
                return (_jsxs("span", { style: { color: toneText(tone) }, children: [_jsx("span", { "aria-hidden": true, style: { fontSize: 8, marginRight: 3 }, children: arrowGlyph(num) }), formatValue(num, c.format, { context: "table", signed: true }), _jsxs("span", { className: "clui-sr", children: [" (", toneWord(tone), ")"] })] }));
            }
            case "sparkline":
                return Array.isArray(v) ? (_jsx("span", { style: { display: "inline-block", width: 90, verticalAlign: "middle" }, children: _jsx(Sparkline, { data: v, height: 22, label: c.label, format: c.format }) })) : ("–");
            default:
                return v === null || v === undefined ? "–" : String(v);
        }
    };
    const exportTable = {
        columns: columns.filter((c) => c.type !== "sparkline").map((c) => ({ key: c.key, label: c.label })),
        rows,
    };
    return (_jsxs("figure", { className: ["clui", className].filter(Boolean).join(" "), style: style, children: [(title || subtitle || csv || search) && (_jsxs("div", { className: "clui-head", children: [_jsxs("div", { className: "clui-head-text", children: [title && _jsx("h3", { className: "clui-title", children: title }), subtitle && _jsx("p", { className: "clui-subtitle", children: subtitle })] }), (csv || search) && (_jsxs("div", { className: "clui-toolbar", children: [search && (_jsx("input", { type: "search", className: "clui-tool clui-search", placeholder: "Search", "aria-label": "Search the table", value: query, onChange: (e) => {
                                    setQuery(e.target.value);
                                    setPage(0);
                                } })), csv && (_jsx("button", { type: "button", className: "clui-tool", onClick: () => downloadCSV(exportTable, "table.csv"), "aria-label": "Download data as CSV", children: "CSV" }))] }))] })), search && query && (_jsxs("p", { className: "clui-table-count", role: "status", children: [sorted.length, " of ", indexed.length, " rows"] })), _jsx("div", { ref: wrapRef, className: "clui-table-wrap", style: { border: 0, maxHeight }, tabIndex: maxHeight ? 0 : undefined, onScroll: virtual ? (e) => setScrollTop(e.currentTarget.scrollTop) : undefined, children: _jsxs("table", { className: "clui-table", style: { fontSize: 13 }, "aria-rowcount": virtual ? visibleRows.length + 1 : undefined, children: [_jsx("thead", { children: _jsx("tr", { children: columns.map(header) }) }), _jsxs("tbody", { children: [padTop > 0 && (_jsx("tr", { "data-spacer": true, "aria-hidden": true, style: { height: padTop }, children: _jsx("td", { colSpan: columns.length, style: { padding: 0, border: 0 } }) })), drawn.map(({ row: r, index }, i) => (_jsx("tr", { "aria-rowindex": virtual ? first + i + 2 : undefined, "data-selectable": onSelect ? "" : undefined, tabIndex: onSelect ? 0 : undefined, onClick: onSelect ? () => onSelect({ index, row: r }) : undefined, onKeyDown: onSelect
                                        ? (e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                onSelect({ index, row: r });
                                            }
                                        }
                                        : undefined, children: columns.map((c, j) => j === 0 ? (_jsx("th", { scope: "row", "data-align": "left", children: cell(c, r) }, c.key)) : (_jsx("td", { "data-align": c.type && c.type !== "text" ? "right" : "left", children: cell(c, r) }, c.key))) }, index))), padBottom > 0 && (_jsx("tr", { "data-spacer": true, "aria-hidden": true, style: { height: padBottom }, children: _jsx("td", { colSpan: columns.length, style: { padding: 0, border: 0 } }) })), sorted.length === 0 && (_jsx("tr", { children: _jsxs("td", { colSpan: columns.length, "data-align": "left", style: { color: "var(--clui-ink-2)" }, children: ["No rows match \u201C", query, "\u201D."] }) }))] }), totals && (_jsx("tfoot", { children: _jsx("tr", { style: { fontWeight: 600 }, children: columns.map((c, j) => (_jsx("td", { "data-align": j === 0 || !c.type || c.type === "text" ? "left" : "right", style: { borderTop: "1px solid var(--clui-axis)" }, children: c.type === "sparkline" ? "" : cell(c, totals, true) }, c.key))) }) }))] }) }), pageSize && pages > 1 && (_jsxs("nav", { className: "clui-pager", "aria-label": "Table pages", children: [_jsx("button", { type: "button", className: "clui-tool", disabled: pageNow === 0, onClick: () => setPage(pageNow - 1), children: "Previous" }), _jsxs("span", { role: "status", children: [pageNow * pageSize + 1, "\u2013", Math.min(sorted.length, (pageNow + 1) * pageSize), " of ", sorted.length] }), _jsx("button", { type: "button", className: "clui-tool", disabled: pageNow >= pages - 1, onClick: () => setPage(pageNow + 1), children: "Next" })] })), source && (_jsx("figcaption", { className: "clui-foot", children: _jsxs("span", { className: "clui-source", children: ["Source: ", source] }) }))] }));
}
