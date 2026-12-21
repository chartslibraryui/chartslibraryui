"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare, formatValue } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, useActiveIndex, useCustomTooltip } from "./core/frame.js";
import { useWords } from "./core/words.js";
export function WaffleChart({ data, label, value, total: totalProp, format: formatIn, grid = 10, remainderLabel = "Remainder", height, ...frame }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const cells = grid * grid;
    const { parts, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { parts: [], issues: [{ level: "error", message: "No data to display." }] };
        const items = [];
        for (const row of data) {
            const r = readNum(row?.[value]);
            const name = String(row?.[label] ?? "");
            if (r.state === "invalid" || (r.value !== null && r.value < 0)) {
                issues.push({ level: "error", message: `"${name}" must be a number of zero or more.` });
            }
            else if (r.value === null)
                issues.push({ level: "warning", ...localizedIssue(`"${name}" has no value and is left out.`, `« ${name} » est ignoré faute de valeur.`, `„${name}“ wurde ausgelassen, da der Wert fehlt.`) });
            else
                items.push({ row, name, value: r.value });
        }
        const names = items.map((d) => d.name);
        const dup = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
        if (dup.length)
            issues.push({ level: "warning", ...localizedIssue(`Duplicate names: ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Each is drawn as its own part; add them up first if that is not intended.`, `Noms en double : ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Chaque élément est tracé séparément. Additionnez-les au préalable si nécessaire.`, `Doppelte Namen: ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Jeder Anteil wird einzeln gezeichnet. Addieren Sie sie bei Bedarf vorher.`) });
        const sum = items.reduce((a, b) => a + b.value, 0);
        const total = totalProp ?? sum;
        if (totalProp !== undefined && sum > totalProp + 1e-9)
            issues.push({ level: "error", message: `Parts add up to ${formatValue(sum, format)}, more than the total of ${formatValue(totalProp, format)}.` });
        if (total <= 0 && !issues.some((i) => i.level === "error"))
            issues.push({ level: "error", message: "The total is zero." });
        const withRest = [...items];
        if (total > sum)
            withRest.push({ name: remainderLabel, value: total - sum });
        const raw = withRest.map((d) => (total ? (d.value / total) * cells : 0));
        const squares = raw.map(Math.floor);
        let left = cells - squares.reduce((a, b) => a + b, 0);
        raw
            .map((v, i) => ({ i, rem: v - Math.floor(v) }))
            .sort((a, b) => b.rem - a.rem)
            .forEach(({ i }) => {
            if (left > 0) {
                squares[i]++;
                left--;
            }
        });
        let slot = 0;
        const parts = withRest.map((d, i) => ({
            ...d,
            share: total ? d.value / total : 0,
            squares: squares[i],
            color: total > sum && i === withRest.length - 1 ? tokens.contextSoft : tokens.series(slot++),
        }));
        const tinyHidden = parts.filter((p) => p.value > 0 && p.squares === 0);
        if (tinyHidden.length)
            issues.push({ level: "note", ...localizedIssue(`${tinyHidden.map((p) => p.name).join(", ")} round to less than one square; see the table.`, `Moins d’un carré après arrondi pour ${tinyHidden.map((p) => p.name).join(", ")}. Consultez le tableau.`, `Nach der Rundung ergibt sich weniger als ein Feld für ${tinyHidden.map((p) => p.name).join(", ")}. Siehe Tabelle.`) });
        return { parts, issues };
    }, [data, label, value, totalProp, cells, remainderLabel, format]);
    const legend = parts.map((p, i) => ({ key: `${i}:${p.name}`, label: `${p.name} ${formatShare(p.share, 0, locale)}`, color: p.color }));
    const table = {
        columns: [
            { key: "name", label },
            { key: "value", label: value, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "share", label: L.share, align: "right", format: (v) => formatShare(v, 1, locale) },
        ],
        rows: parts.map((p) => ({ name: p.name, value: p.value, share: p.share })),
    };
    const summary = `Waffle chart, ${cells} squares. ${parts.map((p) => `${p.name}: ${formatShare(p.share, 0, locale)}`).join(", ")}.`;
    const h = height ?? 220;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: h, issues: issues, table: table, summary: summary, legend: legend, children: ({ width }) => _jsx(WafflePlot, { width: width, height: h, parts: parts, grid: grid }) }));
}
function WafflePlot({ width, height, parts, grid, }) {
    const locale = useLocale();
    const custom = useCustomTooltip();
    const L = useWords();
    const { active, setActive, keyProps } = useActiveIndex(parts.length, {
        describe: (i) => ({ row: parts[i].row }),
        announce: (i) => `${parts[i].name}: ${formatShare(parts[i].share, 0, locale)}`,
    });
    const size = Math.min(height, width);
    const gap = 2;
    const cell = (size - gap * (grid - 1)) / grid;
    const owner = [];
    parts.forEach((p, i) => {
        for (let k = 0; k < p.squares; k++)
            owner.push(i);
    });
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: size, role: "group", "aria-roledescription": "chart", "aria-label": "Waffle chart. Use arrow keys to read parts.", ...keyProps, children: [owner.map((o, k) => {
                        const col = Math.floor(k / grid);
                        const row = grid - 1 - (k % grid);
                        return (_jsx("rect", { x: col * (cell + gap), y: row * (cell + gap), width: cell, height: cell, rx: Math.min(3, cell / 4), style: { fill: parts[o].color }, className: `clui-mark${active !== null && active !== o ? " clui-dim" : ""}`, onPointerEnter: () => setActive(o), onPointerLeave: () => setActive(null), onPointerDown: custom ? () => setActive(o) : undefined, children: !custom && _jsx("title", { children: `${parts[o].name}: ${formatShare(parts[o].share, 1, locale)}` }) }, k));
                    }), !custom && active !== null && parts[active] && (_jsxs("g", { "aria-hidden": true, children: [_jsx("text", { x: size + 20, y: size / 2 - 8, className: "clui-label-strong", style: { fontSize: 22 }, children: formatShare(parts[active].share, 0, locale) }), _jsx("text", { x: size + 20, y: size / 2 + 14, className: "clui-annot", children: parts[active].name })] }))] }), custom && active !== null && parts[active] && (_jsx(ChartTooltip, { x: size / 2, y: size / 2, width: width, height: size, row: parts[active].row, data: { title: parts[active].name, rows: [{ label: L.share, value: formatShare(parts[active].share, 1, locale) }] } }))] }));
}
