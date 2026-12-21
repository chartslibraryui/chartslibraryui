"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare, formatValue } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { arcPath } from "./core/path.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
const SWEEP = Math.PI * 1.5;
const FONT = 11;
export function RadialBarChart({ data, label, value, target, max: maxProp, format: formatIn, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const isPct = format === "percent" || (typeof format === "object" && format !== null && "kind" in format && format.kind === "percent");
    const max = maxProp ?? (isPct ? 1 : 100);
    const { rings, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { rings: [], issues: [{ level: "error", message: "No data to display." }] };
        const rings = [];
        let skipped = 0;
        let badGoal = 0;
        let over = 0;
        let negative = 0;
        for (const r of data) {
            const n = readNum(r?.[value]);
            const g = target ? readNum(r?.[target]) : { value: max, state: "ok" };
            if (n.state === "invalid" || g.state === "invalid") {
                issues.push({ level: "error", message: `"${String(r?.[label] ?? "")}" has a non-numeric value or goal.` });
                continue;
            }
            if (n.value === null) {
                skipped++;
                continue;
            }
            if (g.value === null || g.value <= 0) {
                badGoal++;
                continue;
            }
            let v = n.value;
            if (v < 0) {
                negative++;
                v = 0;
            }
            if (v > g.value)
                over++;
            rings.push({ name: String(r?.[label] ?? ""), value: n.value, goal: g.value, share: Math.min(1, v / g.value), row: r });
        }
        if (skipped)
            issues.push({ level: "note", ...localizedIssue(`${plural(skipped, "row")} without a value ${agree(skipped, "are")} not drawn.`, `Lignes ignorées faute de valeur : ${skipped}.`, `Zeilen ohne Wert wurden ausgelassen. Anzahl: ${skipped}.`) });
        if (badGoal)
            issues.push({ level: "note", ...localizedIssue(`${plural(badGoal, "row")} without a positive goal ${agree(badGoal, "are")} not drawn.`, `Lignes ignorées faute d’objectif positif : ${badGoal}.`, `Zeilen ohne positives Ziel wurden ausgelassen. Anzahl: ${badGoal}.`) });
        if (over)
            issues.push({ level: "note", ...localizedIssue(`${plural(over, "ring")} passed the goal and ${agree(over, "are")} drawn full; the label shows the real share.`, `Anneaux au-dessus de l’objectif remplis en entier : ${over}. L’étiquette indique la part réelle.`, `Ringe über dem Ziel sind voll gefüllt. Anzahl: ${over}. Die Beschriftung zeigt den tatsächlichen Anteil.`) });
        if (negative)
            issues.push({ level: "note", ...localizedIssue(`${plural(negative, "negative value")} ${agree(negative, "are")} drawn as an empty ring.`, `Valeurs négatives tracées comme des anneaux vides : ${negative}.`, `Negative Werte erscheinen als leere Ringe. Anzahl: ${negative}.`) });
        if (rings.length > 8)
            issues.push({ level: "warning", ...localizedIssue(`${rings.length} rings are hard to compare; consider a bar chart past 6.`, `Il est difficile de comparer ${rings.length} anneaux. Au-delà de six, envisagez un graphique en barres.`, `${rings.length} Ringe lassen sich schwer vergleichen. Verwenden Sie bei mehr als sechs Ringen gegebenenfalls ein Balkendiagramm.`) });
        return { rings, issues };
    }, [data, label, value, target, max]);
    const height = hProp ?? Math.max(220, Math.min(420, rings.length * 40 + 90));
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = {
        columns: [
            { key: "name", label },
            { key: "value", label: value, align: "right", format: f },
            { key: "goal", label: target ?? L.target, align: "right", format: f },
            { key: "share", label: L.progress, align: "right", format: (v) => formatShare(v, 0, locale) },
        ],
        rows: rings.map((r) => ({ name: r.name, value: r.value, goal: r.goal, share: r.goal > 0 ? r.value / r.goal : null })),
    };
    const summary = `Radial bar chart of ${rings.length} goals. ${rings.map((r) => `${r.name} ${formatShare(r.value / r.goal, 0, locale)} of ${formatValue(r.goal, format)}`).join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(Plot, { width, height, rings, format }) }));
}
function Plot(p) {
    const locale = useLocale(p.format);
    const L = useWords();
    const { width, height, rings } = p;
    const { active, setActive, keyProps } = useActiveIndex(rings.length, { describe: (i) => ({ label: rings[i]?.name, row: rings[i]?.row }) });
    const R = Math.max(50, Math.min(height / 2 - 6, width / 2 - 6));
    const need = Math.max(0, ...rings.map((r) => textWidth(`${r.name} ${formatShare(r.goal > 0 ? r.value / r.goal : 0, 0, locale)}`, FONT) + 12));
    const cx = Math.max(width / 2, Math.min(width - R - 6, need + 14));
    const cy = height / 2;
    const labelRoom = cx - 12;
    const hole = R * 0.28;
    const step = (R - hole) / Math.max(1, rings.length);
    const thick = Math.max(6, Math.min(22, step * 0.72));
    return (_jsxs(_Fragment, { children: [_jsx("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Radial bar chart. Use arrow keys to read rings.", ...keyProps, children: rings.map((r, i) => {
                    const outer = R - i * step;
                    const inner = outer - thick;
                    const mid = (outer + inner) / 2;
                    const c = tokens.series(i);
                    const pct = formatShare(r.goal > 0 ? r.value / r.goal : 0, 0, locale);
                    const name = truncate(r.name, Math.max(0, labelRoom - textWidth(` ${pct}`, FONT) - 6), FONT);
                    return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, onPointerEnter: () => setActive(i), onPointerLeave: () => setActive(null), children: [_jsx("path", { d: arcPath(cx, cy, inner, outer, 0, SWEEP), style: { fill: "var(--clui-grid)" } }), r.share > 0 && _jsx("path", { d: arcPath(cx, cy, inner, outer, 0, SWEEP * r.share), style: { fill: c } }), _jsxs("text", { x: cx - 8, y: cy - mid, dy: "0.32em", textAnchor: "end", className: "clui-label", "aria-hidden": true, children: [_jsx("tspan", { style: { fill: "var(--clui-ink-2)" }, children: name }), _jsx("tspan", { className: "clui-label-strong", dx: 5, children: pct })] })] }, i));
                }) }), active !== null && rings[active] && (_jsx(ChartTooltip, { row: rings[active]?.row, x: cx + (R - active * step) * Math.sin(SWEEP * rings[active].share), y: cy - (R - active * step) * Math.cos(SWEEP * rings[active].share), width: width, height: height, data: {
                    title: rings[active].name,
                    rows: [
                        { label: L.value, value: formatValue(rings[active].value, p.format, { context: "tooltip" }), color: tokens.series(active), shape: "square", strong: true },
                        { label: L.target, value: formatValue(rings[active].goal, p.format, { context: "tooltip" }) },
                        { label: L.progress, value: formatShare(rings[active].value / rings[active].goal, 1, locale) },
                    ],
                } }))] }));
}
