"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare } from "./core/format.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { sequentialStep } from "./core/scale.js";
import { useLocale } from "./core/provider.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
export function ConfusionMatrix({ data, actual, predicted, count, classes: order, normalize = "row", height: hProp, ...frame }) {
    const locale = useLocale();
    const orderSig = (order ?? []).join("|");
    const prep = useMemo(() => {
        const issues = [];
        const empty = { classes: [], m: [], rowSum: [], colSum: [], total: 0, correct: 0 };
        if (!Array.isArray(data) || !data.length)
            return { mx: empty, issues: [{ level: "error", message: "No data to display." }] };
        const seen = [];
        const add = (c) => {
            if (!seen.includes(c))
                seen.push(c);
        };
        const pairs = [];
        let invalid = 0;
        let negative = 0;
        let blank = 0;
        for (const r of data) {
            const a = r?.[actual];
            const p = r?.[predicted];
            if (a === null || a === undefined || String(a).trim() === "" || p === null || p === undefined || String(p).trim() === "") {
                blank++;
                continue;
            }
            let n = 1;
            if (count) {
                const v = readNum(r?.[count]);
                if (v.state === "invalid") {
                    invalid++;
                    continue;
                }
                if (v.value === null) {
                    blank++;
                    continue;
                }
                if (v.value < 0) {
                    negative++;
                    continue;
                }
                n = v.value;
            }
            add(String(a));
            add(String(p));
            pairs.push([String(a), String(p), n]);
        }
        if (invalid)
            issues.push({ level: "error", message: `"${count}" has ${plural(invalid, "non-numeric value")}.` });
        if (negative)
            issues.push({ level: "error", message: `${plural(negative, "negative count")}; counts must be zero or more.` });
        if (blank)
            issues.push({ level: "note", ...localizedIssue(`${plural(blank, "row")} without an actual or predicted class ${agree(blank, "are")} left out.`, `Lignes sans classe réelle ou prédite ignorées : ${blank}.`, `Zeilen ohne Ist- oder Vorhersageklasse wurden ausgelassen. Anzahl: ${blank}.`) });
        const classes = order?.length ? [...order, ...seen.filter((c) => !order.includes(c))] : seen;
        if (order?.length && classes.length > order.length)
            issues.push({ level: "note", ...localizedIssue(`Classes not in \`classes\` were added at the end: ${classes.slice(order.length).join(", ")}.`, `Classes absentes de « classes » ajoutées à la fin : ${classes.slice(order.length).join(", ")}.`, `Klassen außerhalb von „classes“ wurden am Ende ergänzt: ${classes.slice(order.length).join(", ")}.`) });
        const k = classes.length;
        const m = classes.map(() => new Array(k).fill(0));
        for (const [a, p, n] of pairs)
            m[classes.indexOf(a)][classes.indexOf(p)] += n;
        const rowSum = m.map((r) => r.reduce((s, v) => s + v, 0));
        const colSum = classes.map((_, j) => m.reduce((s, r) => s + r[j], 0));
        const total = rowSum.reduce((s, v) => s + v, 0);
        const correct = classes.reduce((s, _, i) => s + m[i][i], 0);
        if (!invalid && total <= 0)
            issues.push({ level: "error", message: "No predictions to display." });
        const never = classes.filter((_, i) => rowSum[i] === 0);
        if (never.length && total > 0)
            issues.push({ level: "note", ...localizedIssue(`${never.join(", ")} never appear${never.length === 1 ? "s" : ""} as the actual class, so there is no recall to show.`, `Aucune occurrence réelle pour ${never.join(", ")}. Le rappel ne peut pas être affiché.`, `Keine tatsächlichen Beispiele für ${never.join(", ")}. Daher kann die Trefferquote nicht angezeigt werden.`) });
        if (k > 12)
            issues.push({ level: "warning", ...localizedIssue(`${k} classes make a dense grid; consider grouping the rare ones.`, `Avec ${k} classes, la grille est dense. Pensez à regrouper les classes rares.`, `Bei ${k} Klassen wird das Raster dicht. Fassen Sie bei Bedarf seltene Klassen zusammen.`) });
        return { mx: { classes, m, rowSum, colSum, total, correct }, issues };
    }, [data, actual, predicted, count, orderSig]);
    const { mx } = prep;
    const { classes, m, rowSum, colSum, total, correct } = mx;
    const k = classes.length;
    const height = hProp ?? Math.max(200, Math.min(560, k * 48 + 96));
    const recall = (i) => (rowSum[i] > 0 ? m[i][i] / rowSum[i] : null);
    const precision = (j) => (colSum[j] > 0 ? m[j][j] / colSum[j] : null);
    let worst = null;
    for (let i = 0; i < k; i++)
        for (let j = 0; j < k; j++)
            if (i !== j && m[i][j] > 0 && (!worst || m[i][j] > worst.n))
                worst = { a: i, p: j, n: m[i][j] };
    const table = {
        columns: [
            { key: "a", label: "Actual" },
            { key: "p", label: "Predicted" },
            { key: "n", label: "Count", align: "right" },
            { key: "s", label: "Share of actual", align: "right", format: (v) => (v === null ? "–" : formatShare(v, 1, locale)) },
        ],
        rows: classes.flatMap((a, i) => classes.map((p, j) => ({ a, p, n: m[i][j], s: rowSum[i] > 0 ? m[i][j] / rowSum[i] : null }))),
    };
    const summary = `Confusion matrix of ${total} predictions across ${k} classes. Accuracy ${total > 0 ? formatShare(correct / total, 1, locale) : "–"}. ${classes
        .map((c, i) => `${c}: recall ${recall(i) === null ? "–" : formatShare(recall(i), 0, locale)}, precision ${precision(i) === null ? "–" : formatShare(precision(i), 0, locale)}`)
        .join("; ")}.${worst ? ` Most common mistake: ${classes[worst.a]} predicted as ${classes[worst.p]} (${worst.n}).` : ""}`;
    return (_jsx(ChartFrame, { ...frame, height: height, issues: prep.issues, table: table, summary: summary, children: ({ width }) => _jsx(Grid, { width, height, mx, normalize, recall, precision }) }));
}
function Grid(p) {
    const locale = useLocale();
    const { width, height, mx, normalize, recall, precision } = p;
    const { classes, m, rowSum, total, correct } = mx;
    const k = classes.length;
    const { active, setActive, keyProps } = useActiveIndex(k * k, { columns: k, describe: (i) => ({ label: `Actual ${classes[Math.floor(i / k)]}, predicted ${classes[i % k]}` }) });
    const labelW = Math.min(Math.max(...classes.map((c) => textWidth(c, AXIS_FONT)), textWidth("Precision", AXIS_FONT), 24) + 16, width * 0.28);
    const metaW = 58;
    const headH = 36;
    const footH = 26;
    const capH = 20;
    const cell = Math.max(18, Math.min(84, (width - labelW - metaW - 8) / Math.max(1, k), (height - headH - footH - capH) / Math.max(1, k)));
    const left = labelW;
    const top = headH;
    const maxCount = Math.max(0, ...m.flat());
    const share = (i, j) => (rowSum[i] > 0 ? m[i][j] / rowSum[i] : 0);
    const stepOf = (i, j) => {
        const v = normalize === "row" ? share(i, j) : m[i][j];
        const hi = normalize === "row" ? 1 : maxCount;
        return v <= 0 ? 0 : sequentialStep(v, 0, hi, 7);
    };
    const a = active !== null ? { i: Math.floor(active / k), j: active % k } : null;
    const two = cell >= 46;
    const one = cell >= 30;
    const pct = (v) => (v === null ? "–" : formatShare(v, 0, locale));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Confusion matrix. Use arrow keys to move between cells.", ...keyProps, children: [_jsx("text", { x: left, y: 10, className: "clui-annot", children: "Predicted" }), _jsx("text", { x: labelW - 10, y: top - 6, textAnchor: "end", className: "clui-annot", children: "Actual" }), _jsx("text", { x: left + k * cell + metaW - 6, y: top - 6, textAnchor: "end", className: "clui-annot", children: "Recall" }), classes.map((c, j) => (_jsx("text", { x: left + j * cell + cell / 2, y: top - 6, textAnchor: "middle", className: "clui-tick", children: truncate(c, Math.max(cell - 4, 28), AXIS_FONT) }, c))), classes.map((c, i) => (_jsxs("g", { children: [_jsx("text", { x: labelW - 10, y: top + i * cell + cell / 2, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(c, labelW - 14, AXIS_FONT) }), classes.map((_, j) => {
                                const step = stepOf(i, j);
                                const x = left + j * cell;
                                const y = top + i * cell;
                                const fill = step === 0 ? "var(--clui-surface)" : tokens.seq(step);
                                const ink = step === 0 ? "var(--clui-ink-3)" : tokens.seqInk(step);
                                const main = normalize === "row" ? (rowSum[i] > 0 ? formatShare(share(i, j), 0, locale) : "–") : String(m[i][j]);
                                return (_jsxs("g", { onPointerEnter: () => setActive(i * k + j), onPointerLeave: () => setActive(null), children: [_jsx("rect", { x: x + 1, y: y + 1, width: cell - 2, height: cell - 2, rx: 2, style: { fill, stroke: step === 0 ? "var(--clui-grid)" : "none" } }), i === j && _jsx("rect", { x: x + 3, y: y + 3, width: cell - 6, height: cell - 6, rx: 2, fill: "none", style: { stroke: ink, opacity: 0.45 }, strokeDasharray: "3 2", "aria-hidden": true }), one && (_jsx("text", { x: x + cell / 2, y: y + cell / 2 - (two && normalize === "row" ? 6 : 0), dy: "0.32em", textAnchor: "middle", style: { fontSize: 11, fontWeight: i === j ? 600 : 400, fill: ink, fontVariantNumeric: "tabular-nums" }, "aria-hidden": true, children: main })), two && normalize === "row" && (_jsx("text", { x: x + cell / 2, y: y + cell / 2 + 9, dy: "0.32em", textAnchor: "middle", style: { fontSize: 9.5, fill: ink, fontVariantNumeric: "tabular-nums" }, "aria-hidden": true, children: m[i][j] }))] }, j));
                            }), _jsx("text", { x: left + k * cell + metaW - 6, y: top + i * cell + cell / 2, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)", fontVariantNumeric: "tabular-nums" }, children: pct(recall(i)) })] }, c))), _jsx("text", { x: labelW - 10, y: top + k * cell + 14, dy: "0.32em", textAnchor: "end", className: "clui-annot", children: "Precision" }), classes.map((c, j) => (_jsx("text", { x: left + j * cell + cell / 2, y: top + k * cell + 14, dy: "0.32em", textAnchor: "middle", className: "clui-tick", style: { fill: "var(--clui-ink)", fontVariantNumeric: "tabular-nums" }, children: pct(precision(j)) }, c))), _jsxs("text", { x: left, y: top + k * cell + footH + 10, dy: "0.32em", className: "clui-label", children: [_jsxs("tspan", { className: "clui-label-strong", children: ["Accuracy ", total > 0 ? formatShare(correct / total, 1, locale) : "–"] }), " \u00B7 ", correct, " of ", total, " correct"] }), a && _jsx("rect", { x: left + a.j * cell, y: top + a.i * cell, width: cell, height: cell, fill: "none", style: { stroke: "var(--clui-ink)" }, strokeWidth: 2, rx: 2, pointerEvents: "none" })] }), a && (_jsx(ChartTooltip, { x: left + a.j * cell + cell / 2, y: top + a.i * cell + cell / 2, width: width, height: height, data: {
                    title: a.i === a.j ? `${classes[a.i]}: correct` : `Actual ${classes[a.i]}, predicted ${classes[a.j]}`,
                    rows: [
                        { label: "Count", value: String(m[a.i][a.j]), strong: true },
                        { label: `Share of actual ${classes[a.i]}`, value: rowSum[a.i] > 0 ? formatShare(share(a.i, a.j), 1, locale) : "–" },
                        { label: "Share of all predictions", value: total > 0 ? formatShare(m[a.i][a.j] / total, 1, locale) : "–" },
                    ],
                } }))] }));
}
