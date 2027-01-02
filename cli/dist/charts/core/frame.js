"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { Component, createContext, useContext, useCallback, useId, useLayoutEffect, useEffect, useMemo, useRef, useState, } from "react";
import { hasError, issueMessage, issuePrefix, toCSV } from "./data.js";
import { downloadChart } from "./export.js";
import { useLocale } from "./provider.js";
import { ChartScope, DEFAULT_WORDS, useWords, useSelectHandler, useSyncId } from "./words.js";
export { ChartWordsProvider, DEFAULT_WORDS, useWords } from "./words.js";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
export function useWidth(fixed, fallback = 640) {
    const ref = useRef(null);
    const [width, setWidth] = useState(fixed ?? 0);
    useIsoLayoutEffect(() => {
        if (fixed)
            return setWidth(fixed);
        const el = ref.current;
        if (!el)
            return;
        if (typeof ResizeObserver === "undefined")
            return setWidth(el.clientWidth || fallback);
        const measure = () => setWidth(Math.floor(el.clientWidth || el.getBoundingClientRect().width || 0));
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, [fixed, fallback]);
    return [ref, width];
}
export function KeySwatch({ color, shape = "square", swatch }) {
    const s = swatch ?? { background: color };
    if (shape === "line")
        return _jsx("span", { className: "clui-key clui-key-line", style: s, "aria-hidden": true });
    if (shape === "dash")
        return (_jsx("span", { className: "clui-key clui-key-line", style: { background: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)` }, "aria-hidden": true }));
    if (shape === "dot")
        return _jsx("span", { className: "clui-key clui-key-dot", style: s, "aria-hidden": true });
    if (shape === "ring")
        return _jsx("span", { className: "clui-key clui-key-ring", style: { borderColor: color }, "aria-hidden": true });
    if (shape === "band")
        return _jsx("span", { className: "clui-key clui-key-band", style: s, "aria-hidden": true });
    return _jsx("span", { className: "clui-key", style: s, "aria-hidden": true });
}
export function Legend({ items, hidden, onToggle, onHover, }) {
    const L = useWords();
    if (!items.length)
        return null;
    return (_jsx("ul", { className: "clui-legend", "aria-label": L.legend, children: items.map((it) => {
            const off = hidden?.has(it.key);
            const content = (_jsxs(_Fragment, { children: [_jsx(KeySwatch, { color: it.color, shape: it.shape, swatch: it.swatch }), _jsx("span", { children: it.label })] }));
            return (_jsx("li", { onPointerEnter: () => onHover?.(it.key), onPointerLeave: () => onHover?.(null), children: onToggle && !it.fixed ? (_jsx("button", { type: "button", className: "clui-legend-btn", "aria-pressed": !off, "data-off": off || undefined, onClick: () => onToggle(it.key), onFocus: () => onHover?.(it.key), onBlur: () => onHover?.(null), title: `${off ? L.show : L.hide} ${it.label}`, children: content })) : (_jsx("span", { className: "clui-legend-item", children: content })) }, it.key));
        }) }));
}
export function useSeriesToggle(keys) {
    const sig = keys.join("\u0000");
    const [off, setHidden] = useState(() => new Set());
    const [focus, setFocus] = useState(null);
    const toggle = useCallback((key) => setHidden((prev) => {
        const next = new Set([...prev].filter((k) => keys.includes(k)));
        if (next.has(key))
            next.delete(key);
        else if (keys.length - next.size > 1)
            next.add(key);
        return next;
    }), [sig]);
    const hidden = useMemo(() => {
        const known = [...off].filter((k) => keys.includes(k));
        return new Set(known.length < keys.length ? known : []);
    }, [off, sig]);
    return { hidden, toggle, focus, setFocus };
}
const TooltipRendererContext = createContext(undefined);
export function useCustomTooltip() {
    return typeof useContext(TooltipRendererContext) === "function";
}
function liveRegion() {
    if (typeof document === "undefined")
        return null;
    let el = document.getElementById("clui-live");
    if (!el) {
        el = document.createElement("div");
        el.id = "clui-live";
        el.className = "clui-sr";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        el.setAttribute("aria-atomic", "true");
        document.body.appendChild(el);
    }
    return el;
}
export function announceChart(text) {
    const live = liveRegion();
    if (live)
        live.textContent = text;
}
export function tooltipText(data) {
    const rows = data.rows.map((r) => [r.label, r.value].filter(Boolean).join(" ") + (r.note ? ` ${r.note}` : "")).join(", ");
    return [data.title ? `${data.title}:` : "", rows, data.footer ?? ""].filter(Boolean).join(" ").trim();
}
export function ChartTooltip({ x, y, width, height, data, row, announcementKey, }) {
    const renderTooltip = useContext(TooltipRendererContext);
    const ref = useRef(null);
    const text = data ? tooltipText(data) : "";
    const content = data && typeof renderTooltip === "function" ? renderTooltip({ data, row: row }) : undefined;
    const extension = content !== null && typeof content === "object" && "append" in content;
    const custom = content !== undefined && content !== null && content !== false;
    useIsoLayoutEffect(() => {
        const tip = ref.current;
        const plot = tip?.parentElement;
        if (!tip || !plot || !custom)
            return;
        tip.style.translate = "";
        const box = tip.getBoundingClientRect();
        const bounds = plot.getBoundingClientRect();
        const dx = Math.max(bounds.left + 4 - box.left, Math.min(0, bounds.right - 4 - box.right));
        const dy = Math.max(bounds.top + 4 - box.top, Math.min(0, bounds.bottom - 4 - box.bottom));
        tip.style.translate = dx + "px " + dy + "px";
    });
    const announced = useRef(undefined);
    useEffect(() => {
        const fig = ref.current?.closest("figure");
        if (!text || !fig || !fig.contains(document.activeElement))
            return;
        if (announcementKey !== undefined && Object.is(announced.current, announcementKey))
            return;
        announced.current = announcementKey;
        announceChart(text);
    }, [text, announcementKey]);
    if (!data)
        return null;
    const flip = x > width * 0.55;
    const top = Math.max(8, Math.min(height - 8, y));
    const style = {
        ...(custom ? { maxWidth: Math.max(0, Math.min(280, width - 18)), minWidth: Math.max(0, Math.min(140, width - 18)), overflowWrap: "anywhere" } : {}),
        left: x,
        top,
        transform: `translate(${flip ? "calc(-100% - 14px)" : "14px"}, ${top > height * 0.6 ? "-100%" : top < height * 0.3 ? "0" : "-50%"})`,
    };
    return (_jsx("div", { ref: ref, className: "clui-tooltip", style: style, "aria-hidden": "true", hidden: content === null || content === false, "data-export": custom || undefined, children: content === undefined || extension
            ? _jsxs(_Fragment, { children: [_jsx(DefaultTooltipContent, { data: data }), extension ? content.append : null] })
            : content }));
}
function DefaultTooltipContent({ data }) {
    return (_jsxs(_Fragment, { children: [data.title && _jsx("div", { className: "clui-tooltip-title", children: data.title }), data.rows.length > 0 && (_jsx("table", { children: _jsx("tbody", { children: data.rows.map((r, i) => (_jsxs("tr", { "data-strong": r.strong || undefined, children: [_jsxs("td", { className: "clui-tooltip-label", children: [r.color && _jsx(KeySwatch, { color: r.color, shape: r.shape }), _jsx("span", { children: r.label })] }), _jsxs("td", { className: "clui-tooltip-value", children: [r.value, r.note && _jsxs("span", { className: "clui-tooltip-note", children: [" ", r.note] })] })] }, i))) }) })), data.footer && _jsx("div", { className: "clui-tooltip-footer", children: data.footer })] }));
}
export function localPoint(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
const syncGroups = new Map();
function syncSubscribe(id, fn) {
    let group = syncGroups.get(id);
    if (!group)
        syncGroups.set(id, (group = new Set()));
    group.add(fn);
    return () => {
        group.delete(fn);
        if (!group.size)
            syncGroups.delete(id);
    };
}
function syncSend(id, m) {
    syncGroups.get(id)?.forEach((fn) => fn(m));
}
export function useActiveIndex(count, opts = {}) {
    const [selection, setLocal] = useState(null);
    const { pointKeys } = opts;
    let index = selection?.index ?? -1;
    if (selection && pointKeys && !Object.is(pointKeys[index], selection.key))
        index = pointKeys.indexOf(selection.key);
    const active = index >= 0 && index < count ? index : null;
    if (selection && active === null)
        setLocal(null);
    const onSelect = useSelectHandler();
    const cols = opts.columns;
    const customTooltip = useCustomTooltip();
    const syncId = useSyncId();
    const [me] = useState(() => Symbol("chart"));
    const live = useRef({ count, describe: opts.describe, pointKeys });
    useIsoLayoutEffect(() => {
        live.current = { count, describe: opts.describe, pointKeys };
    });
    const choose = useCallback((i) => {
        const key = i === null ? undefined : live.current.pointKeys?.[i];
        setLocal((previous) => i === null ? null : previous?.index === i && Object.is(previous.key, key) ? previous : { index: i, key });
    }, []);
    const setActive = useCallback((i) => {
        choose(i);
        if (syncId)
            syncSend(syncId, { source: me, index: i, label: i === null ? undefined : live.current.describe?.(i)?.label });
    }, [syncId, me, choose]);
    useEffect(() => {
        if (!syncId)
            return;
        return syncSubscribe(syncId, (m) => {
            if (m.source === me)
                return;
            const { count: n, describe } = live.current;
            if (m.index === null)
                return choose(null);
            let j = m.index;
            if (m.label !== undefined && describe) {
                j = -1;
                for (let k = 0; k < n; k++)
                    if (describe(k)?.label === m.label) {
                        j = k;
                        break;
                    }
            }
            choose(j >= 0 && j < n ? j : null);
        });
    }, [syncId, me, choose]);
    const select = (i) => {
        if (!onSelect || i === null || i < 0 || i >= count || opts.canSelect?.(i) === false)
            return;
        onSelect({ index: i, ...opts.describe?.(i) });
    };
    const onKeyDown = (e) => {
        if (e.key === "Escape" && opts.onEscape?.()) {
            e.preventDefault();
            setActive(null);
            return;
        }
        if (!count)
            return;
        if ((e.key === "Enter" || e.key === " ") && onSelect && active !== null) {
            e.preventDefault();
            select(active);
            if (opts.canSelect?.(active))
                setActive(null);
            return;
        }
        const cur = active ?? -1;
        let next = cur;
        switch (e.key) {
            case "ArrowRight":
                next = Math.min(count - 1, cur + 1);
                break;
            case "ArrowLeft":
                next = Math.max(0, cur < 0 ? 0 : cur - 1);
                break;
            case "ArrowDown":
                next = cols ? Math.min(count - 1, cur < 0 ? 0 : cur + cols) : Math.min(count - 1, cur + 1);
                break;
            case "ArrowUp":
                next = cols ? Math.max(0, cur - cols) : Math.max(0, cur < 0 ? 0 : cur - 1);
                break;
            case "Home":
                next = 0;
                break;
            case "End":
                next = count - 1;
                break;
            case "Escape":
                next = null;
                break;
            default:
                return;
        }
        e.preventDefault();
        setActive(next);
        if (next !== null && opts.announce) {
            const live = liveRegion();
            if (live)
                live.textContent = opts.announce(next);
        }
    };
    const keyProps = {
        tabIndex: 0,
        onKeyDown,
        onBlur: (e) => {
            const next = e.relatedTarget;
            if (customTooltip && next?.matches("[data-clui-image-export]") &&
                next.closest("figure") === e.currentTarget.closest("figure"))
                return;
            setActive(null);
        },
        onClick: onSelect ? () => select(active) : undefined,
        "data-selectable": onSelect && (!opts.canSelect || (active !== null && opts.canSelect(active))) ? "" : undefined,
    };
    return { active, setActive, selectIndex: select, keyProps };
}
export const TABLE_VIEW_LIMIT = 1000;
export function DataTable({ table, maxHeight }) {
    const L = useWords();
    const total = table.rows.length;
    const rows = total > TABLE_VIEW_LIMIT ? table.rows.slice(0, TABLE_VIEW_LIMIT) : table.rows;
    return (_jsx("div", { className: "clui-table-wrap", style: maxHeight ? { maxHeight } : undefined, tabIndex: 0, role: "region", "aria-label": table.caption ?? L.dataTable, children: _jsxs("table", { className: "clui-table", children: [table.caption && _jsx("caption", { className: "clui-sr", children: table.caption }), _jsx("thead", { children: _jsx("tr", { children: table.columns.map((c) => (_jsx("th", { scope: "col", "data-align": c.align ?? "left", children: c.label }, c.key))) }) }), _jsx("tbody", { children: rows.map((row, i) => (_jsx("tr", { children: table.columns.map((c, j) => {
                            const v = row[c.key];
                            const text = c.format ? c.format(v, row) : v === null || v === undefined ? "–" : String(v);
                            return j === 0 ? (_jsx("th", { scope: "row", "data-align": c.align ?? "left", children: text }, c.key)) : (_jsx("td", { "data-align": c.align ?? "left", children: text }, c.key));
                        }) }, i))) }), total > rows.length && (_jsx("tfoot", { children: _jsx("tr", { children: _jsx("td", { colSpan: table.columns.length, className: "clui-table-more", children: L.tableTruncated.replace("{shown}", rows.length.toLocaleString()).replace("{total}", total.toLocaleString()) }) }) }))] }) }));
}
export function downloadCSV(table, filename = "chart-data.csv") {
    const csv = toCSV(table.columns, table.rows);
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ChartMessage({ issues, height, empty: emptyText = "No data", title }) {
    const L = useWords();
    const errors = issues.filter((i) => i.level === "error");
    const empty = errors.length === 1 && errors[0].message === "No data to display.";
    return (_jsxs("div", { className: "clui-message", style: { minHeight: height }, role: empty ? "status" : "alert", "data-kind": empty ? "empty" : "error", children: [_jsx("div", { className: "clui-message-title", children: empty ? emptyText : (title ?? L.cannotDraw) }), !empty && (_jsx("ul", { children: errors.slice(0, 4).map((e, i) => (_jsx("li", { children: e.message }, i))) }))] }));
}
export function ChartSkeleton({ height, label = "Loading…" }) {
    const bars = [0.55, 0.8, 0.45, 0.95, 0.7, 0.6, 0.85, 0.5];
    return (_jsxs("div", { className: "clui-skeleton", style: { height: height || 120 }, role: "status", "aria-live": "polite", "aria-busy": "true", children: [_jsx("span", { className: "clui-sr", children: label }), bars.map((h, i) => (_jsx("span", { className: "clui-skeleton-bar", style: { height: `${h * 100}%` }, "aria-hidden": true }, i)))] }));
}
class ChartBoundary extends Component {
    state = { error: null };
    static getDerivedStateFromError(error) {
        return { error };
    }
    componentDidCatch(error, info) {
        if (typeof console !== "undefined")
            console.error("[chart] render failed", error, info.componentStack);
    }
    componentDidUpdate(previous) {
        if (this.state.error && previous.children !== this.props.children)
            this.setState({ error: null });
    }
    render() {
        if (this.state.error)
            return (_jsx(ChartMessage, { height: this.props.height, issues: [{ level: "error", message: `${this.props.failedLabel}: ${this.state.error.message}` }] }));
        return this.props.children;
    }
}
export function ChartFrame(props) {
    const parentTooltip = useContext(TooltipRendererContext);
    return (_jsx(ChartScope, { labels: props.words, onSelect: props.onSelect, syncId: props.syncId, children: _jsx(TooltipRendererContext.Provider, { value: props.renderTooltip ?? parentTooltip, children: _jsx(FrameBody, { ...props }) }) }));
}
function FrameBody(props) {
    const L = useWords();
    const locale = useLocale(props.issueFormat);
    const { title, subtitle, source, footnote, height = 280, width: fixedWidth, mode, toolbar = true, showNotes = true, loading = false, empty, className, style, titleAs: TitleTag = "h3", legend, legendHidden, onLegendToggle, onLegendHover, issues = [], table, summary, description, csvName, minWidth = 0, defaultView = "chart", crumbs, drillBack, children, } = props;
    const figRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const fileName = csvName?.replace(/\.csv$/i, "") ?? (typeof title === "string" ? slug(title) : "chart");
    const exportImage = async (kind) => {
        if (!figRef.current || busy)
            return;
        setBusy(true);
        try {
            await downloadChart(figRef.current, kind, fileName);
        }
        catch (err) {
            if (typeof console !== "undefined")
                console.error("[chart] image export failed", err);
        }
        finally {
            setBusy(false);
        }
    };
    const [ref, measured] = useWidth(fixedWidth);
    const [view, setView] = useState(defaultView);
    const id = useId();
    const failed = !loading && hasError(issues);
    const notes = loading || !showNotes ? [] : issues.filter((i) => (showNotes === "warnings" ? i.level === "warning" : i.level !== "error"));
    const plotWidth = Math.max(measured, minWidth);
    useEffect(() => {
        liveRegion();
    }, []);
    useIsoLayoutEffect(() => {
        const plot = figRef.current?.querySelector('svg[tabindex="0"], [data-clui-plot]');
        if (plot && plot.getAttribute("aria-describedby") !== `${id}-s`)
            plot.setAttribute("aria-describedby", `${id}-s`);
    });
    return (_jsxs("figure", { ref: figRef, className: ["clui", className].filter(Boolean).join(" "), "data-mode": mode, style: { ...(fixedWidth ? { width: fixedWidth } : null), ...style }, "aria-labelledby": title ? `${id}-t` : undefined, "aria-describedby": `${id}-s`, children: [(title || subtitle || (toolbar && !failed && !loading)) && (_jsxs("div", { className: "clui-head", children: [_jsxs("div", { className: "clui-head-text", children: [title && (_jsx(TitleTag, { className: "clui-title", id: `${id}-t`, children: title })), subtitle && _jsx("p", { className: "clui-subtitle", children: subtitle })] }), toolbar && !failed && !loading && (_jsxs("div", { className: "clui-toolbar", children: [table && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "clui-tool", "aria-pressed": view === "table", onClick: () => setView((v) => (v === "chart" ? "table" : "chart")), children: view === "chart" ? L.table : L.chart }), _jsx("button", { type: "button", className: "clui-tool", onClick: () => downloadCSV(table, csvName ?? (typeof title === "string" ? slug(title) : "chart-data") + ".csv"), "aria-label": L.downloadCsv, children: L.csv })] })), _jsx("button", { type: "button", className: "clui-tool", onClick: () => exportImage("png"), "aria-label": L.downloadPng, "data-clui-image-export": true, disabled: busy, children: L.png }), _jsx("button", { type: "button", className: "clui-tool", onClick: () => exportImage("svg"), "aria-label": L.downloadSvg, "data-clui-image-export": true, disabled: busy, children: L.svg })] }))] })), crumbs && crumbs.length > 1 && (_jsxs("nav", { className: "clui-crumbs", "aria-label": L.drilldown, children: [drillBack && (_jsx("button", { type: "button", className: "clui-crumb-btn", onClick: () => {
                            drillBack();
                            figRef.current?.querySelector('svg[tabindex="0"]')?.focus();
                        }, children: L.back })), crumbs.map((c, i) => (_jsxs("span", { className: "clui-crumb", children: [i > 0 && _jsx("span", { "aria-hidden": true, children: " \u203A " }), c.onClick && i < crumbs.length - 1 ? (_jsx("button", { type: "button", className: "clui-crumb-btn", onClick: () => {
                                    c.onClick?.();
                                    if (drillBack)
                                        figRef.current?.querySelector('svg[tabindex="0"]')?.focus();
                                }, children: c.label })) : (_jsx("span", { "aria-current": i === crumbs.length - 1 ? "location" : undefined, children: c.label }))] }, i)))] })), legend && legend.length > 0 && !failed && !loading && view === "chart" && (_jsx(Legend, { items: legend, hidden: legendHidden, onToggle: onLegendToggle, onHover: onLegendHover })), _jsx("p", { className: "clui-sr", id: `${id}-s`, children: failed
                    ? issues.filter((i) => i.level === "error").map((i) => i.message).join(" ")
                    : (description ?? summary.replace(DEFAULT_WORDS.useArrowKeys, L.useArrowKeys)) }), _jsx("div", { ref: ref, className: "clui-plot", style: { minHeight: height || 120, overflowX: minWidth && measured < minWidth ? "auto" : undefined }, children: loading ? (_jsx(ChartSkeleton, { height: height, label: L.loading })) : failed ? (_jsx(ChartMessage, { issues: issues, height: height, empty: empty ?? (L.noData === "No data" ? "No data to display" : L.noData) })) : view === "table" && table ? (_jsx(DataTable, { table: table, maxHeight: Math.max(height, 200) })) : measured > 0 ? (_jsx(ChartBoundary, { height: height, failedLabel: L.renderingFailed, children: _jsx("div", { style: { position: "relative", width: plotWidth, minHeight: height || undefined }, children: children({ width: plotWidth, height }) }) })) : (_jsx("div", { style: { height: height || 120 }, "aria-hidden": true })) }), (notes.length > 0 || source || footnote) && (_jsxs("figcaption", { className: "clui-foot", children: [notes.map((n, i) => (_jsxs("span", { className: "clui-note", "data-level": n.level, children: [`${issuePrefix(n.level, n.level === "warning" ? L.check : L.note, locale)}: `, issueMessage(n, locale)] }, i))), footnote && _jsx("span", { className: "clui-note", children: footnote }), source && _jsxs("span", { className: "clui-source", children: [L.source, ": ", source] })] }))] }));
}
function slug(s) {
    return (s
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "chart-data");
}
