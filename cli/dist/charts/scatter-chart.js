"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AXIS_FONT, XGrid, YGrid, axisWidth } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue, logTickFormatter, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, useSeriesToggle, } from "./core/frame.js";
import { linearScale, logDomain, logScale, outsideAxis, validAxisDomain, valueDomain } from "./core/scale.js";
import { textWidth, plural, agree } from "./core/text.js";
const CANVAS_MIN = 5000;
const CELL = 24;
const HIT_RADIUS = 40;
export function ScatterChart({ data, x, y, size, group, name, xLabel, yLabel, xFormat: xFormatIn, format: formatIn, yFormat: yFormatIn, sizeFormat: sizeFormatIn, labelPoints = [], xRef, yRef, trend = false, zero = false, highlight, xDomain, yDomain, xScale, yScale, height = 320, ...frame }) {
    const xFormat = useFormat(xFormatIn);
    const yFormat = useFormat(formatIn ?? yFormatIn);
    const sizeFormat = useFormat(sizeFormatIn);
    const { points, issues, groups } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return {
                points: [],
                issues: [{ level: "error", message: "No data to display." }],
                groups: [],
            };
        const points = [];
        let missing = 0;
        let invalid = 0;
        let negSize = 0;
        data.forEach((row, i) => {
            const rx = readNum(row?.[x]);
            const ry = readNum(row?.[y]);
            const rs = size ? readNum(row?.[size]) : null;
            if (rx.state === "invalid" || ry.state === "invalid" || rs?.state === "invalid")
                return void invalid++;
            if (rx.value === null || ry.value === null)
                return void missing++;
            if (rs && rs.value !== null && rs.value < 0)
                return void negSize++;
            points.push({
                i,
                x: rx.value,
                y: ry.value,
                s: rs?.value ?? null,
                g: group ? String(row?.[group] ?? "") : "",
                n: name ? String(row?.[name] ?? `#${i + 1}`) : `#${i + 1}`,
            });
        });
        if (invalid)
            issues.push({
                level: "error",
                message: `${plural(invalid, "row")} ${agree(invalid, "have")} non-numeric x, y or size values.`,
            });
        if (negSize)
            issues.push({
                level: "error",
                message: `${plural(negSize, "row")} ${agree(negSize, "have")} a negative bubble size; area can't be negative.`,
            });
        if (missing)
            issues.push({
                level: "note",
                ...localizedIssue(`${plural(missing, "row")} without both x and y ${agree(missing, "are")} not drawn.`, `Lignes ignorées faute de valeur x ou y : ${missing}.`, `Zeilen ohne x- oder y-Wert wurden ausgelassen. Anzahl: ${missing}.`),
            });
        if (!points.length && !invalid)
            issues.push({ level: "error", message: "No complete (x, y) pairs to draw." });
        const groups = group ? [...new Set(points.map((p) => p.g))] : [];
        if (groups.length > 3)
            issues.push({
                level: "warning",
                ...localizedIssue(`${groups.length} groups: colours beyond three are hard to tell apart in a scatter. Consider small multiples.`, `Nombre de groupes : ${groups.length}. Les couleurs sont difficiles à distinguer au-delà de trois. Envisagez des petits multiples.`, `Anzahl der Gruppen: ${groups.length}. Mehr als drei Farben sind schwer zu unterscheiden. Verwenden Sie bei Bedarf kleine Mehrfachdiagramme.`),
            });
        return { points, issues, groups };
    }, [data, x, y, size, group, name]);
    const groupColors = useMemo(() => new Map(groups.slice(0, 8).map((g, i) => [g, tokens.series(i)])), [groups]);
    const colorOf = useCallback((g) => group ? groupColors.get(g) ?? tokens.context : tokens.series(0), [group, groupColors]);
    const legend = groups.map((g) => ({ key: g, label: g, color: colorOf(g), shape: "dot" }));
    const toggle = useSeriesToggle(groups);
    const xLog = xScale === "log";
    const yLog = yScale === "log";
    const fixedX = validAxisDomain(xDomain, xLog);
    const fixedY = validAxisDomain(yDomain, yLog);
    const { shown, scalePoints, logOmitted, clipped } = useMemo(() => {
        const visible = toggle.hidden.size ? points.filter((p) => !toggle.hidden.has(p.g)) : points;
        const scalePoints = xLog || yLog ? visible.filter((p) => (!xLog || p.x > 0) && (!yLog || p.y > 0)) : visible;
        const shown = fixedX || fixedY ? scalePoints.filter((p) => !outsideAxis(p.x, fixedX) && !outsideAxis(p.y, fixedY)) : scalePoints;
        return { shown, scalePoints, logOmitted: visible.length - scalePoints.length, clipped: scalePoints.length - shown.length };
    }, [points, toggle.hidden, fixedX, fixedY, xLog, yLog]);
    const axisIssues = [];
    if ((xDomain && !fixedX) || (yDomain && !fixedY))
        axisIssues.push({
            level: "warning", ...localizedIssue("Use increasing, finite bounds for each axis. Log bounds must be positive.", "Utilisez des limites finies et croissantes sur chaque axe. Les limites logarithmiques doivent être positives.", "Verwenden Sie endliche, aufsteigende Grenzen auf jeder Achse. Logarithmische Grenzen müssen positiv sein."),
        });
    if (logOmitted)
        axisIssues.push({
            level: "warning", ...localizedIssue(`${plural(logOmitted, "point")} with a nonpositive log coordinate ${agree(logOmitted, "are")} left out of the plot.`, `Points ignorés car une coordonnée logarithmique n’est pas positive : ${logOmitted}.`, `Punkte mit einer nicht positiven Log-Koordinate wurden ausgelassen. Anzahl: ${logOmitted}.`),
        });
    if (clipped)
        axisIssues.push({
            level: "warning", ...localizedIssue(`${plural(clipped, "point")} outside the fixed axes ${clipped === 1 ? "is" : "are"} clipped.`, `Points tronqués hors des axes fixes : ${clipped}.`, `Punkte außerhalb der festen Achsen wurden abgeschnitten. Anzahl: ${clipped}.`),
        });
    let tableRows;
    const table = {
        columns: [
            { key: "n", label: name ?? "Point" },
            ...(group ? [{ key: "g", label: group }] : []),
            {
                key: "x",
                label: xLabel ?? x,
                align: "right",
                format: (v) => formatValue(v, xFormat, { context: "table" }),
            },
            {
                key: "y",
                label: yLabel ?? y,
                align: "right",
                format: (v) => formatValue(v, yFormat, { context: "table" }),
            },
            ...(size
                ? [
                    {
                        key: "s",
                        label: size,
                        align: "right",
                        format: (v) => formatValue(v, sizeFormat, { context: "table" }),
                    },
                ]
                : []),
        ],
        get rows() {
            return (tableRows ??= points.map((p) => ({ n: p.n, g: p.g, x: p.x, y: p.y, s: p.s })));
        },
    };
    const fit = trend ? linearFit(xLog || yLog
        ? shown.map((p) => ({ x: xLog ? Math.log10(p.x) : p.x, y: yLog ? Math.log10(p.y) : p.y }))
        : shown) : null;
    const summary = `Scatter plot of ${points.length} points, ${yLabel ?? y} against ${xLabel ?? x}.${fit ? ` Trend: correlation ${fit.r.toFixed(2)}.` : ""}${axisIssues.length ? " " + axisIssues.map((issue) => issue.message).join(" ") : ""} Use arrow keys to step through points.`;
    return (_jsx(ChartFrame, { issueFormat: yFormat ?? xFormat, ...frame, height: height, issues: axisIssues.length ? [...issues, ...axisIssues] : issues, table: table, summary: summary, legend: legend, legendHidden: toggle.hidden, onLegendToggle: groups.length > 1 ? toggle.toggle : undefined, children: ({ width }) => (_jsx(ScatterPlot, { sourceRows: data, width,
            height,
            points: shown,
            scalePoints,
            fixedX, fixedY, xLog, yLog,
            colorOf,
            xFormat,
            yFormat,
            sizeFormat,
            labelPoints,
            xRef,
            yRef,
            zero,
            fit,
            xLabel: xLabel ?? x,
            yLabel: yLabel ?? y,
            size,
            highlight })) }));
}
export function linearFit(points) {
    const n = points.length;
    if (n < 3)
        return null;
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (const p of points) {
        sx += p.x;
        sy += p.y;
        sxx += p.x * p.x;
        sxy += p.x * p.y;
        syy += p.y * p.y;
    }
    const den = n * sxx - sx * sx;
    if (den === 0)
        return null;
    const slope = (n * sxy - sx * sy) / den;
    const intercept = (sy - slope * sx) / n;
    const r = (n * sxy - sx * sy) / Math.sqrt(den * (n * syy - sy * sy) || 1);
    return { slope, intercept, r };
}
function ScatterPlot(p) {
    const { width, height, points, scalePoints, fixedX, fixedY, xLog, yLog } = p;
    const clip = !!(fixedX || fixedY || xLog || yLog);
    const order = useMemo(() => points.map((_, i) => i).sort((a, b) => points[a].x - points[b].x), [points]);
    const keys = useMemo(() => clip ? order.map((i) => points[i].i) : undefined, [clip, order, points]);
    const { active, setActive, keyProps } = useActiveIndex(points.length, {
        pointKeys: keys,
        describe: (i) => {
            const point = points[order[i]];
            return { ...(clip ? { label: point.n } : {}), row: p.sourceRows[point.i] };
        },
    });
    const activePt = active !== null ? points[order[active]] : null;
    const { xRef, yRef, xFormat, yFormat, zero, size, highlight, colorOf, labelPoints } = p;
    const clipId = useId();
    const geometry = useMemo(() => {
        const ys = scalePoints.map((d) => d.y).concat(yRef ?? []);
        const yd = yLog ? logDomain(ys, { domain: fixedY, ensureSpan: true }) : valueDomain(ys, {
            includeZero: zero, domain: fixedY, ensureSpan: !!fixedY, ticks: Math.max(3, Math.floor(height / 60)),
        });
        const fy = (yLog ? logTickFormatter : tickFormatter)(yFormat, yd.ticks);
        const left = Math.max(axisWidth(yd.ticks.map(fy)), 8);
        const right = width - 12;
        const top = 18;
        const bottom = height - 38;
        const xs = scalePoints.map((d) => d.x).concat(xRef ?? []);
        const xd = xLog ? logDomain(xs, { domain: fixedX, ensureSpan: true }) : valueDomain(xs, {
            includeZero: zero, domain: fixedX, ensureSpan: !!fixedX, ticks: Math.max(3, Math.floor((right - left) / 90)),
        });
        const fx = (xLog ? logTickFormatter : tickFormatter)(xFormat, xd.ticks);
        return {
            yd, fy, xd, fx, left, right, top, bottom,
            sx: (xLog ? logScale : linearScale)(xd.domain, [left, right]), sy: (yLog ? logScale : linearScale)(yd.domain, [bottom, top]),
        };
    }, [height, scalePoints, fixedX, fixedY, xLog, yLog, width, xFormat, xRef, yFormat, yRef, zero]);
    const { yd, fy, xd, fx, left, right, top, bottom, sx, sy } = geometry;
    const dense = points.length > 400;
    const big = points.length >= CANVAS_MIN;
    const radius = useMemo(() => {
        let max = 0;
        if (size)
            for (const point of points)
                max = Math.max(max, point.s ?? 0);
        return (d) => size && d.s !== null && max > 0 ? 3 + Math.sqrt(d.s / max) * 18 : dense ? 2.5 : 4;
    }, [dense, points, size]);
    const colorFor = useMemo(() => {
        const names = highlight && new Set(highlight);
        return (d) => names && !names.has(d.n) ? tokens.context : colorOf(d.g);
    }, [colorOf, highlight]);
    const drawOrder = useMemo(() => size ? points.map((_, i) => i).sort((a, b) => (points[b].s ?? 0) - (points[a].s ?? 0)) : null, [points, size]);
    const labeled = useMemo(() => labelPoints.length ? points.filter((d) => labelPoints.includes(d.n)) : [], [labelPoints, points]);
    const rank = useMemo(() => {
        const r = new Int32Array(order.length);
        order.forEach((k, i) => { r[k] = i; });
        return r;
    }, [order]);
    const projected = useMemo(() => {
        if (points.length < 2000)
            return null;
        const xs = new Float32Array(points.length);
        const ys = new Float32Array(points.length);
        const cols = Math.max(1, Math.ceil(width / CELL) + 1);
        const cells = new Map();
        const bucket = (x, y) => Math.floor(y / CELL) * cols + Math.floor(x / CELL);
        points.forEach((d, k) => {
            xs[k] = sx(d.x);
            ys[k] = sy(d.y);
            const key = bucket(xs[k], ys[k]);
            const list = cells.get(key);
            if (list)
                list.push(k);
            else
                cells.set(key, [k]);
        });
        return { xs, ys, cells, cols, bucket };
    }, [points, sx, sy, width]);
    const svgRef = useRef(null);
    const canvasRef = useRef(null);
    const [canvasUnavailable, setCanvasUnavailable] = useState(false);
    const [theme, setTheme] = useState(0);
    useLayoutEffect(() => {
        if (!big || typeof MutationObserver === "undefined")
            return;
        const bump = () => setTheme((revision) => revision + 1);
        const observer = new MutationObserver(bump);
        for (let ancestor = svgRef.current?.parentElement; ancestor; ancestor = ancestor.parentElement) {
            observer.observe(ancestor, { attributes: true, attributeFilter: ["class", "data-mode", "data-theme", "style"] });
        }
        const query = window.matchMedia?.("(prefers-color-scheme: dark)");
        query?.addEventListener?.("change", bump);
        return () => {
            observer.disconnect();
            query?.removeEventListener?.("change", bump);
        };
    }, [big]);
    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        if (!big || !projected || !svgRef.current || !canvas)
            return;
        let ctx = null;
        try {
            ctx = canvas.getContext("2d");
        }
        catch {
        }
        if (!ctx) {
            setCanvasUnavailable(true);
            return;
        }
        const styles = getComputedStyle(svgRef.current);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        if (clip) {
            ctx.beginPath();
            ctx.rect(left * dpr, top * dpr, (right - left) * dpr, (bottom - top) * dpr);
            ctx.clip();
        }
        const stamps = new Map();
        const colors = new Map();
        const stampFor = (color, r, crowded) => {
            const snapped = Math.round(r * 4) / 4;
            const key = color + "|" + snapped + "|" + crowded;
            let stamp = stamps.get(key);
            if (stamp)
                return stamp;
            stamp = document.createElement("canvas");
            stamp.width = stamp.height = Math.ceil((snapped * 2 + 2) * dpr);
            const mark = stamp.getContext("2d");
            const center = stamp.width / 2;
            if (!colors.has(color)) {
                const name = /^var\((--[\w-]+)\)/.exec(color)?.[1];
                colors.set(color, name ? styles.getPropertyValue(name).trim() || "#888" : color);
            }
            mark.beginPath();
            mark.arc(center, center, snapped * dpr, 0, Math.PI * 2);
            mark.globalAlpha = crowded ? 0.28 : size ? 0.7 : 0.6;
            mark.fillStyle = colors.get(color);
            mark.fill();
            if (size || !crowded) {
                mark.globalAlpha = crowded ? 0.5 : 1;
                mark.strokeStyle = styles.getPropertyValue("--clui-surface").trim();
                mark.lineWidth = 0.5 * dpr;
                mark.stroke();
            }
            stamps.set(key, stamp);
            return stamp;
        };
        for (let j = 0; j < points.length; j++) {
            const k = drawOrder?.[j] ?? j;
            const x = projected.xs[k];
            const y = projected.ys[k];
            const crowded = (projected.cells.get(projected.bucket(x, y))?.length ?? 0) > 24;
            const mark = stampFor(colorFor(points[k]), radius(points[k]), crowded);
            ctx.drawImage(mark, Math.round(x * dpr - mark.width / 2), Math.round(y * dpr - mark.height / 2));
        }
    }, [big, clip, top, bottom, left, right, colorFor, drawOrder, height, points, projected, radius, size, theme, width]);
    const onMove = (e) => {
        const { x: mx, y: my } = localPoint(e);
        const px = mx + left;
        const py = my + top;
        let best = -1;
        let bd = HIT_RADIUS * HIT_RADIUS;
        const test = (k) => {
            const dx = (projected?.xs[k] ?? sx(points[k].x)) - px;
            const dy = (projected?.ys[k] ?? sy(points[k].y)) - py;
            const dist = dx * dx + dy * dy;
            if (dist < bd) {
                bd = dist;
                best = k;
            }
        };
        if (projected) {
            const cx = Math.floor(px / CELL);
            const cy = Math.floor(py / CELL);
            for (let x = Math.max(0, cx - 2); x <= Math.min(projected.cols - 1, cx + 2); x++) {
                for (let y = Math.max(0, cy - 2); y <= cy + 2; y++) {
                    const dx = Math.max(x * CELL - px, 0, px - (x + 1) * CELL);
                    const dy = Math.max(y * CELL - py, 0, py - (y + 1) * CELL);
                    if (dx * dx + dy * dy <= bd)
                        projected.cells.get(y * projected.cols + x)?.forEach(test);
                }
            }
        }
        else
            points.forEach((_, k) => test(k));
        setActive(best >= 0 ? rank[best] : null);
    };
    const onCanvas = big && !canvasUnavailable;
    const fitY = (x) => {
        const value = p.fit.intercept + p.fit.slope * (xLog ? Math.log10(x) : x);
        return sy(yLog ? 10 ** value : value);
    };
    const plotClip = clip ? `url(#${clipId})` : undefined;
    const grid = (_jsxs(_Fragment, { children: [_jsx(YGrid, { ticks: yd.ticks, y: sy, x0: left, x1: right, format: fy }), _jsx(XGrid, { ticks: xd.ticks, x: sx, y0: top, y1: bottom, format: fx })] }));
    return (_jsxs(_Fragment, { children: [onCanvas && (_jsxs(_Fragment, { children: [_jsx("svg", { width: width, height: height, "aria-hidden": true, style: { position: "absolute", left: 0, top: 0, pointerEvents: "none" }, children: grid }), _jsx("canvas", { ref: canvasRef, "data-clui-scatter-canvas": true, "aria-hidden": true, style: { position: "absolute", left: 0, top: 0, width, height, pointerEvents: "none" } })] })), _jsxs("svg", { ref: svgRef, style: big ? { position: "relative" } : undefined, width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Scatter plot. Use arrow keys to step through points.", ...keyProps, children: [!onCanvas && grid, _jsxs("text", { x: left, y: 10, className: "clui-annot", "aria-hidden": true, children: [p.yLabel, " \u2191"] }), _jsxs("text", { x: right, y: height - 4, textAnchor: "end", className: "clui-annot", "aria-hidden": true, children: [p.xLabel, " \u2192"] }), clip && _jsx("defs", { children: _jsx("clipPath", { id: clipId, children: _jsx("rect", { x: left, y: top, width: right - left, height: bottom - top }) }) }), p.xRef !== undefined && (!xLog || p.xRef > 0) && !outsideAxis(p.xRef, fixedX) && (_jsx("line", { x1: sx(p.xRef), x2: sx(p.xRef), y1: top, y2: bottom, style: { stroke: "var(--clui-ink-2)" }, strokeDasharray: "4 3" })), p.yRef !== undefined && (!yLog || p.yRef > 0) && !outsideAxis(p.yRef, fixedY) && (_jsx("line", { x1: left, x2: right, y1: sy(p.yRef), y2: sy(p.yRef), style: { stroke: "var(--clui-ink-2)" }, strokeDasharray: "4 3" })), p.fit && (_jsx("line", { x1: sx(xd.domain[0]), x2: sx(xd.domain[1]), y1: fitY(xd.domain[0]), y2: fitY(xd.domain[1]), style: { stroke: "var(--clui-ink-2)" }, strokeWidth: 1.25, clipPath: plotClip ?? "none" })), !onCanvas && (_jsx("g", { clipPath: plotClip, children: (drawOrder ? drawOrder.map((i) => points[i]) : points).map((d) => {
                            const c = colorFor(d);
                            return (_jsx("circle", { cx: sx(d.x), cy: sy(d.y), r: radius(d), style: {
                                    fill: c,
                                    stroke: "var(--clui-surface)",
                                    fillOpacity: p.size ? 0.7 : dense ? 0.6 : 0.9,
                                }, strokeWidth: dense ? 0.5 : 1.5 }, d.i));
                        }) })), labeled.map((d) => {
                        const lx = sx(d.x) + radius(d) + 4;
                        const flip = lx + textWidth(d.n, AXIS_FONT) > right;
                        return (_jsx("text", { x: flip ? sx(d.x) - radius(d) - 4 : lx, y: sy(d.y), dy: "0.32em", textAnchor: flip ? "end" : "start", className: "clui-label clui-halo", children: d.n }, `l${d.i}`));
                    }), activePt && (_jsx("circle", { clipPath: plotClip, cx: sx(activePt.x), cy: sy(activePt.y), r: radius(activePt) + 3, fill: "none", style: { stroke: "var(--clui-ink)" }, strokeWidth: 1.5 })), _jsx("rect", { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerDown: onMove, onPointerLeave: (e) => { if (!clip || e.pointerType !== "touch")
                            setActive(null); } })] }), activePt && (_jsx(ChartTooltip, { row: p.sourceRows[activePt.i], x: sx(activePt.x), y: sy(activePt.y), width: width, height: height, data: {
                    title: activePt.n,
                    rows: [
                        ...(activePt.g
                            ? [{ label: "Group", value: activePt.g, color: p.colorOf(activePt.g), shape: "dot" }]
                            : []),
                        { label: p.xLabel, value: formatValue(activePt.x, p.xFormat, { context: "tooltip" }) },
                        { label: p.yLabel, value: formatValue(activePt.y, p.yFormat, { context: "tooltip" }) },
                        ...(p.size && activePt.s !== null
                            ? [{ label: p.size, value: formatValue(activePt.s, p.sizeFormat, { context: "tooltip" }) }]
                            : []),
                    ],
                } }))] }));
}
