"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId } from "react";
import { textWidth, thinLabels, truncate } from "./text.js";
export const AXIS_FONT = 11;
export const LABEL_FONT = 11;
export function axisWidth(labels, fontSize = AXIS_FONT, pad = 8) {
    return Math.ceil(Math.max(0, ...labels.map((l) => textWidth(l, fontSize)))) + pad;
}
export const AXIS_TITLE_ROOM = 14;
export function AxisLabel({ text, x = 0, anchor = "start", maxWidth }) {
    return (_jsx("text", { x: x, y: 9, dy: "0.32em", textAnchor: anchor, className: "clui-tick", "data-clui-axis-title": true, "aria-hidden": true, children: truncate(text, maxWidth, AXIS_FONT) }));
}
export function YGrid({ ticks, y, x0, x1, format, labels = true, }) {
    return (_jsx("g", { className: "clui-axis", "aria-hidden": true, children: ticks.map((t) => {
            const py = Math.round(y(t)) + 0.5;
            return (_jsxs("g", { children: [_jsx("line", { x1: x0, x2: x1, y1: py, y2: py, style: { stroke: t === 0 ? "var(--clui-axis)" : "var(--clui-grid)" }, shapeRendering: "crispEdges" }), labels && (_jsx("text", { x: x0 - 8, y: py, dy: "0.32em", textAnchor: "end", className: "clui-tick", children: format(t) }))] }, t));
        }) }));
}
export function XGrid({ ticks, x, y0, y1, format, labels = true, labelY, }) {
    const positions = ticks.map((t) => x(t));
    const texts = ticks.map((t) => format(t));
    const keep = thinLabels(positions, texts, AXIS_FONT, 8);
    return (_jsx("g", { className: "clui-axis", "aria-hidden": true, children: ticks.map((t, i) => {
            const px = Math.round(positions[i]) + 0.5;
            return (_jsxs("g", { children: [_jsx("line", { x1: px, x2: px, y1: y0, y2: y1, style: { stroke: t === 0 ? "var(--clui-axis)" : "var(--clui-grid)" }, shapeRendering: "crispEdges" }), labels && keep[i] && (_jsx("text", { x: px, y: labelY ?? y1 + 16, textAnchor: "middle", className: "clui-tick", children: texts[i] }))] }, t));
        }) }));
}
const ROTATED_MAX = 96;
function wrapTwo(label, room, force = false) {
    if (textWidth(label, AXIS_FONT) <= room)
        return [label];
    const words = label.split(/(?<=[\s/–-])/);
    let first = "";
    let k = 0;
    while (k < words.length && textWidth((first + words[k]).trimEnd(), AXIS_FONT) <= room)
        first += words[k++];
    const rest = words.slice(k).join("").trim();
    if (!first.trim())
        return force ? [truncate(label, room, AXIS_FONT)] : null;
    if (textWidth(rest, AXIS_FONT) <= room)
        return [first.trim(), rest];
    return force ? [first.trim(), truncate(rest, room, AXIS_FONT)] : null;
}
function splitLast(label, room) {
    const at = label.trimEnd().lastIndexOf(" ");
    if (at <= 0)
        return null;
    const head = label.slice(0, at).trim();
    const tail = label.slice(at + 1).trim();
    return head && tail && textWidth(head, AXIS_FONT) <= room && textWidth(tail, AXIS_FONT) <= room ? [head, tail] : null;
}
export function planXLabels(labels, step, mode = "auto") {
    const room = Math.max(8, step - 10);
    const plain = labels.every((l) => textWidth(l, AXIS_FONT) <= room);
    if (mode === "thin")
        return { mode: "thin", extra: 0 };
    if (mode === "auto" && plain)
        return { mode: "plain", extra: 0 };
    if (mode === "auto" || mode === "wrap") {
        const lines = labels.map((l) => wrapTwo(l, room, mode === "wrap"));
        if (lines.every((l) => !!l)) {
            const two = lines.some((l) => l.length > 1);
            const even = two ? labels.map((l, i) => (lines[i].length > 1 ? lines[i] : splitLast(l, room) ?? lines[i])) : lines;
            return { mode: two ? "wrap" : "plain", extra: two ? AXIS_FONT + 2 : 0, lines: even };
        }
    }
    if (step >= AXIS_FONT + 2 || mode === "rotate") {
        const longest = Math.min(ROTATED_MAX, Math.max(0, ...labels.map((l) => textWidth(l, AXIS_FONT))));
        return { mode: "rotate", extra: Math.max(0, Math.ceil(longest * Math.SQRT1_2) - 6) };
    }
    return { mode: "thin", extra: 0 };
}
export function XLabels({ positions, labels, y, maxLabelWidth = 120, anchorEnds = false, x0, x1, ticks = false, tickTop, plan, }) {
    if (plan?.mode === "wrap" && plan.lines)
        return (_jsx("g", { className: "clui-axis", "aria-hidden": true, children: positions.map((px, i) => (_jsxs("text", { x: px, y: y, textAnchor: "middle", className: "clui-tick", children: [plan.lines[i].map((line, k) => (_jsx("tspan", { x: px, dy: k === 0 ? 0 : AXIS_FONT + 2, children: line }, k))), plan.lines[i].join(" ") !== labels[i] && _jsx("title", { children: labels[i] })] }, i))) }));
    if (plan?.mode === "rotate")
        return (_jsx("g", { className: "clui-axis", "aria-hidden": true, children: positions.map((px, i) => {
                const text = truncate(labels[i], ROTATED_MAX, AXIS_FONT);
                const ty = y - 6;
                return (_jsxs("text", { x: px + 3, y: ty, textAnchor: "end", transform: `rotate(-45 ${px + 3} ${ty})`, className: "clui-tick", children: [text, text !== labels[i] && _jsx("title", { children: labels[i] })] }, i));
            }) }));
    const shown = labels.map((l) => truncate(l, maxLabelWidth, AXIS_FONT));
    const widths = shown.map((l) => textWidth(l, AXIS_FONT));
    const anchors = positions.map((px, i) => {
        if (anchorEnds && x0 !== undefined && px - widths[i] / 2 < x0)
            return "start";
        if (anchorEnds && x1 !== undefined && px + widths[i] / 2 > x1)
            return "end";
        return "middle";
    });
    const textX = positions.map((px, i) => anchors[i] === "start" ? Math.max(px - 4, x0 ?? px) : anchors[i] === "end" ? Math.min(px + 4, x1 ?? px) : px);
    const centres = textX.map((tx, i) => anchors[i] === "start" ? tx + widths[i] / 2 : anchors[i] === "end" ? tx - widths[i] / 2 : tx);
    const keep = thinLabels(centres, shown, AXIS_FONT, 12);
    return (_jsx("g", { className: "clui-axis", "aria-hidden": true, children: positions.map((px, i) => {
            if (!keep[i])
                return null;
            const anchor = anchors[i];
            const tx = textX[i];
            return (_jsxs("g", { children: [ticks && tickTop !== undefined && (_jsx("line", { x1: px, x2: px, y1: tickTop, y2: tickTop + 4, style: { stroke: "var(--clui-axis)" } })), _jsxs("text", { x: tx, y: y, textAnchor: anchor, className: "clui-tick", children: [shown[i], shown[i] !== labels[i] && _jsx("title", { children: labels[i] })] })] }, i));
        }) }));
}
export function PeriodShade({ x0, x1, top, bottom, label, kind = "forecast", }) {
    const id = useId().replace(/:/g, "");
    if (x1 <= x0)
        return null;
    return (_jsxs("g", { "aria-hidden": true, children: [kind === "partial" && (_jsx("defs", { children: _jsx("pattern", { id: `clui-hatch-${id}`, width: "6", height: "6", patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)", children: _jsx("line", { x1: "0", y1: "0", x2: "0", y2: "6", style: { stroke: "var(--clui-axis)", strokeWidth: 1, opacity: 0.35 } }) }) })), _jsx("rect", { x: x0, y: top, width: x1 - x0, height: bottom - top, style: { fill: kind === "forecast" ? "var(--clui-forecast-bg)" : `url(#clui-hatch-${id})` } }), _jsx("line", { x1: x0, x2: x0, y1: top, y2: bottom, style: { stroke: "var(--clui-axis)" }, strokeDasharray: "2 3" }), label && (_jsx("text", { x: x0 + 6, y: top + 12, className: "clui-annot", children: label }))] }));
}
export function RefLine({ y, x0, x1, label, align = "end", }) {
    return (_jsxs("g", { "aria-hidden": true, children: [_jsx("line", { x1: x0, x2: x1, y1: y, y2: y, style: { stroke: "var(--clui-ink-2)" }, strokeDasharray: "4 3" }), label && (_jsx("text", { x: align === "end" ? x1 : x0, y: y - 5, textAnchor: align === "end" ? "end" : "start", className: "clui-annot clui-halo", children: label }))] }));
}
export function RefBand({ y0, y1, x0, x1, label, }) {
    const top = Math.min(y0, y1);
    const h = Math.abs(y1 - y0);
    return (_jsxs("g", { "aria-hidden": true, children: [_jsx("rect", { x: x0, y: top, width: Math.max(0, x1 - x0), height: h, style: { fill: "var(--clui-ink-2)", opacity: 0.08 } }), label && (_jsx("text", { x: x1, y: top - 5, textAnchor: "end", className: "clui-annot clui-halo", children: label }))] }));
}
export function EventLine({ x, top, bottom, label, right, row = 0, }) {
    const flip = x > right - 90;
    const ty = top + 10 + row * 14;
    return (_jsxs("g", { "aria-hidden": true, className: "clui-event", children: [_jsx("line", { x1: x, x2: x, y1: top, y2: bottom, style: { stroke: "var(--clui-ink-2)", opacity: 0.7 }, strokeDasharray: "2 3" }), _jsx("circle", { cx: x, cy: top, r: 2.5, style: { fill: "var(--clui-ink-2)" } }), label && (_jsx("text", { x: flip ? x - 5 : x + 5, y: ty, textAnchor: flip ? "end" : "start", className: "clui-annot clui-halo", children: label }))] }));
}
export function eventRows(xs, gap = 110) {
    const ends = [];
    return xs.map((x) => {
        let r = ends.findIndex((e) => x - e >= gap);
        if (r < 0)
            r = ends.length;
        ends[r] = x;
        return Math.min(r, 3);
    });
}
export function HaloText(props) {
    return _jsx("text", { ...props, className: ["clui-halo", props.className].filter(Boolean).join(" ") });
}
export function placeEndLabels(ys, minGap = 14, top = 0, bottom = Infinity, maxShift = 28) {
    const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
    const placed = order.map((o) => o.y);
    for (let k = 1; k < placed.length; k++)
        if (placed[k] - placed[k - 1] < minGap)
            placed[k] = placed[k - 1] + minGap;
    const overflow = placed[placed.length - 1] - bottom;
    if (overflow > 0)
        for (let k = 0; k < placed.length; k++)
            placed[k] -= overflow;
    for (let k = 0; k < placed.length; k++)
        placed[k] = Math.max(top, placed[k]);
    for (let k = 1; k < placed.length; k++)
        if (placed[k] - placed[k - 1] < minGap)
            placed[k] = placed[k - 1] + minGap;
    const out = new Array(ys.length);
    let worst = 0;
    order.forEach((o, k) => {
        out[o.i] = placed[k];
        worst = Math.max(worst, Math.abs(placed[k] - o.y));
    });
    return worst > maxShift ? null : out;
}
