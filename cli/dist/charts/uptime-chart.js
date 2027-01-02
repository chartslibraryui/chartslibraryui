"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare, formatUptime } from "./core/format.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { useLocale } from "./core/provider.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
const WORDS = { up: "Operational", degraded: "Degraded", down: "Down", none: "No data" };
function readStatus(raw) {
    if (raw === null || raw === undefined)
        return null;
    const s = String(raw).trim().toLowerCase();
    if (!s)
        return null;
    if (/^(up|ok|operational|healthy|green|online|available)$/.test(s))
        return "up";
    if (/^(degraded|partial|partial outage|minor|warning|warn|yellow|amber|maintenance|degraded performance)$/.test(s))
        return "degraded";
    if (/^(down|outage|major|major outage|critical|red|offline|unavailable|failed)$/.test(s))
        return "down";
    return null;
}
export function UptimeChart({ data, label, x, value, status, degradedBelow = 0.999, downBelow = 0.99, target, height: hProp, ...frame }) {
    const locale = useLocale();
    const prep = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { services: [], periods: [], issues: [{ level: "error", message: "No data to display." }] };
        if (!value && !status)
            return { services: [], periods: [], issues: [{ level: "error", message: "Pass `value` (uptime share) or `status` (a status word)." }] };
        const periods = [];
        const names = [];
        const cell = new Map();
        let invalid = 0;
        let unknownStatus = 0;
        let dupes = 0;
        let percentScale = false;
        if (value) {
            const nums = data.map((r) => readNum(r?.[value])).filter((n) => n.state === "ok" && n.value !== null).map((n) => n.value);
            percentScale = nums.length > 0 && nums.filter((v) => v > 1).length > nums.length / 2 && nums.every((v) => v <= 100);
            const above = percentScale ? 0 : nums.filter((v) => v > 1).length;
            if (above)
                issues.push({ level: "warning", ...localizedIssue(`${plural(above, "value")} above 100% ${agree(above, "are")} counted as 100%.`, `Valeurs au-dessus de 100 %, comptées comme 100 % : ${above}.`, `Werte über 100 % zählen als 100 %. Anzahl: ${above}.`) });
        }
        for (const r of data) {
            const name = String(r?.[label] ?? "").trim() || "(blank)";
            const p = String(r?.[x] ?? "").trim();
            if (!p)
                continue;
            if (!names.includes(name))
                names.push(name);
            if (!periods.includes(p))
                periods.push(p);
            let v = null;
            if (value) {
                const n = readNum(r?.[value]);
                if (n.state === "invalid")
                    invalid++;
                else if (n.value !== null)
                    v = percentScale ? n.value / 100 : Math.min(1, n.value);
            }
            let st = null;
            if (status) {
                const raw = r?.[status];
                st = readStatus(raw);
                if (st === null && raw !== null && raw !== undefined && String(raw).trim() !== "")
                    unknownStatus++;
            }
            const key = `${name}\u0000${p}`;
            if (cell.has(key))
                dupes++;
            cell.set(key, { value: v, status: st, row: r });
        }
        if (invalid)
            issues.push({ level: "error", message: `"${value}" has ${plural(invalid, "non-numeric value")}.` });
        if (percentScale)
            issues.push({ level: "note", ...localizedIssue(`"${value}" looks like percentages (0 to 100), so it is read as percent.`, `« ${value} » ressemble à des pourcentages de 0 à 100. Les valeurs sont lues en pourcentage.`, `„${value}“ sieht nach Prozentwerten von 0 bis 100 aus. Die Werte werden als Prozente behandelt.`) });
        if (unknownStatus)
            issues.push({ level: "note", ...localizedIssue(`${plural(unknownStatus, "status value")} ${agree(unknownStatus, "weren't")} recognised and are drawn from the uptime value, or as no data.`, `États non reconnus : ${unknownStatus}. La disponibilité est utilisée si elle existe. Sinon, les données restent manquantes.`, `Unbekannte Statuswerte: ${unknownStatus}. Wenn vorhanden, wird die Verfügbarkeit verwendet. Sonst fehlen die Daten.`) });
        if (dupes)
            issues.push({ level: "warning", ...localizedIssue(`${plural(dupes, "duplicate service/period row")}; the last one is shown.`, `Lignes service-période en double : ${dupes}. La dernière ligne est affichée.`, `Doppelte Zeilen je Dienst und Zeitraum: ${dupes}. Die letzte wird angezeigt.`) });
        const classify = (v, st) => {
            if (st)
                return st;
            if (v === null)
                return "none";
            return v < downBelow ? "down" : v < degradedBelow ? "degraded" : "up";
        };
        let gaps = 0;
        const services = names.map((name) => {
            const cells = periods.map((p) => {
                const c = cell.get(`${name}\u0000${p}`);
                const st = classify(c?.value ?? null, c?.status ?? null);
                if (st === "none")
                    gaps++;
                return { value: c?.value ?? null, status: st, row: c?.row };
            });
            const counts = { up: 0, degraded: 0, down: 0, none: 0 };
            cells.forEach((c) => counts[c.status]++);
            const vals = cells.map((c) => c.value).filter((v) => v !== null);
            const known = counts.up + counts.degraded + counts.down;
            const uptime = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : known ? counts.up / known : null;
            return { name, cells, uptime, counts };
        });
        if (gaps)
            issues.push({ level: "note", ...localizedIssue(`${plural(gaps, "service-period")} ${agree(gaps, "have")} no data and are drawn grey.`, `Cellules service-période sans données affichées en gris : ${gaps}.`, `Zellen je Dienst und Zeitraum ohne Daten sind grau. Anzahl: ${gaps}.`) });
        if (!value && status)
            issues.push({ level: "note", ...localizedIssue("Uptime is the share of periods marked up (no uptime values were given).", "La disponibilité est la part des périodes marquées comme disponibles. Aucune valeur de disponibilité n’a été fournie.", "Die Verfügbarkeit ist der Anteil der als verfügbar markierten Zeiträume. Es wurden keine Verfügbarkeitswerte angegeben.") });
        return { services, periods, issues };
    }, [data, label, x, value, status, degradedBelow, downBelow]);
    const { services, periods } = prep;
    const rowH = 54;
    const height = hProp ?? Math.max(110, services.length * rowH + 30);
    const legend = ["up", "degraded", "down", "none"].map((s) => ({ key: s, label: WORDS[s], color: fillOf(s), shape: "square" }));
    const pctFmt = (v) => (v === null || v === undefined ? "–" : formatUptime(v, 2, locale));
    const table = {
        columns: [
            { key: "name", label },
            { key: "uptime", label: "Uptime", align: "right", format: pctFmt },
            { key: "up", label: WORDS.up, align: "right" },
            { key: "degraded", label: WORDS.degraded, align: "right" },
            { key: "down", label: WORDS.down, align: "right" },
            { key: "none", label: WORDS.none, align: "right" },
        ],
        rows: services.map((s) => ({ name: s.name, uptime: s.uptime, ...s.counts })),
    };
    const summary = `Uptime of ${plural(services.length, "service")} over ${plural(periods.length, "period")}, ${periods[0] ?? ""} to ${periods[periods.length - 1] ?? ""}. ${services
        .map((s) => `${s.name}: ${s.uptime === null ? "no data" : formatUptime(s.uptime, 2, locale)}, ${s.counts.degraded} degraded and ${s.counts.down} down`)
        .join("; ")}.`;
    return (_jsx(ChartFrame, { ...frame, height: height, issues: prep.issues, table: table, summary: summary, legend: legend, children: ({ width }) => _jsx(Rows, { width, height, services, periods, rowH, target }) }));
}
function fillOf(s) {
    return s === "up" ? tokens.good : s === "degraded" ? tokens.warn : s === "down" ? tokens.bad : tokens.grid;
}
function Rows({ width, height, services, periods, rowH, target }) {
    const locale = useLocale();
    const n = periods.length;
    const { active, setActive, keyProps } = useActiveIndex(services.length * n, {
        columns: n,
        describe: (i) => ({ label: `${services[Math.floor(i / n)]?.name}, ${periods[i % n]}`, row: services[Math.floor(i / n)]?.cells[i % n]?.row }),
    });
    const left = 0;
    const right = width;
    const slot = (right - left) / Math.max(1, n);
    const gap = slot >= 6 ? 2 : slot >= 3 ? 1 : 0;
    const barW = Math.max(1, slot - gap);
    const barH = 24;
    const a = active !== null ? { s: Math.floor(active / n), p: active % n } : null;
    const axisY = services.length * rowH + 8;
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Uptime chart. Use arrow keys to move between services and periods.", ...keyProps, children: [services.map((s, si) => {
                        const y0 = si * rowH;
                        const by = y0 + 20;
                        const below = target !== undefined && s.uptime !== null && s.uptime < target;
                        const upText = s.uptime === null ? "No data" : formatUptime(s.uptime, 2, locale);
                        const upW = textWidth(upText, AXIS_FONT) + (below ? textWidth(` · below ${formatShare(target, 1, locale)} target`, 10.5) : 0);
                        return (_jsxs("g", { children: [_jsx("text", { x: left, y: y0 + 8, dy: "0.32em", className: "clui-tick", style: { fill: "var(--clui-ink)", fontWeight: 600 }, children: truncate(s.name, Math.max(40, width - upW - 16), AXIS_FONT) }), _jsxs("text", { x: right, y: y0 + 8, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: below ? tokens.badText : "var(--clui-ink)", fontVariantNumeric: "tabular-nums" }, children: [upText, below && _jsxs("tspan", { style: { fontSize: 10.5 }, children: [" \u00B7 below ", formatShare(target, 1, locale), " target"] })] }), s.cells.map((c, pi) => {
                                    const bx = left + pi * slot + gap / 2;
                                    const on = a === null || (a.s === si && a.p === pi);
                                    return (_jsxs("g", { onPointerEnter: () => setActive(si * n + pi), onPointerLeave: () => setActive(null), children: [_jsx("rect", { x: bx, y: by, width: barW, height: barH, rx: Math.min(2, barW / 2), style: { fill: fillOf(c.status), opacity: on ? 1 : 0.55 } }), (c.status === "degraded" || c.status === "down") && (_jsx("circle", { cx: bx + barW / 2, cy: by + barH + 5, r: c.status === "down" ? 2.2 : 1.6, style: { fill: "var(--clui-ink-2)" }, "aria-hidden": true })), _jsx("rect", { x: left + pi * slot, y: by - 2, width: slot, height: barH + 10, fill: "transparent" })] }, pi));
                                })] }, s.name));
                    }), n > 0 && (_jsxs("g", { "aria-hidden": true, children: [_jsx("text", { x: left, y: axisY + 6, dy: "0.32em", className: "clui-tick", children: periods[0] }), n > 1 && (_jsx("text", { x: right, y: axisY + 6, dy: "0.32em", textAnchor: "end", className: "clui-tick", children: periods[n - 1] }))] })), a && (_jsx("rect", { x: left + a.p * slot + gap / 2 - 1.5, y: a.s * rowH + 20 - 1.5, width: barW + 3, height: barH + 3, rx: 2.5, fill: "none", style: { stroke: "var(--clui-ink)" }, strokeWidth: 1.5, pointerEvents: "none" }))] }), a && services[a.s] && (_jsx(ChartTooltip, { row: services[a.s].cells[a.p].row, x: left + a.p * slot + slot / 2, y: a.s * rowH + 20, width: width, height: height, data: {
                    title: `${services[a.s].name} · ${periods[a.p]}`,
                    rows: [
                        { label: "Status", value: WORDS[services[a.s].cells[a.p].status], color: fillOf(services[a.s].cells[a.p].status), shape: "square", strong: true },
                        ...(services[a.s].cells[a.p].value !== null ? [{ label: "Uptime", value: formatUptime(services[a.s].cells[a.p].value, 2, locale) }] : []),
                    ],
                } }))] }));
}
