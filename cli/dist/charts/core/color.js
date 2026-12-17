export const PALETTE_SIZE = 8;
export const color = {
    series: (i) => (i < PALETTE_SIZE ? `var(--clui-s${i + 1})` : "var(--clui-context)"),
    seriesInk: (i) => (i < PALETTE_SIZE ? `var(--clui-s${i + 1}-ink)` : "var(--clui-ink)"),
    accent: "var(--clui-s1)",
    context: "var(--clui-context)",
    contextSoft: "var(--clui-context-soft)",
    ink: "var(--clui-ink)",
    ink2: "var(--clui-ink-2)",
    ink3: "var(--clui-ink-3)",
    grid: "var(--clui-grid)",
    axis: "var(--clui-axis)",
    surface: "var(--clui-surface)",
    good: "var(--clui-good)",
    bad: "var(--clui-bad)",
    goodText: "var(--clui-good-text)",
    badText: "var(--clui-bad-text)",
    warn: "var(--clui-warn)",
    warnText: "var(--clui-warn-text)",
    neutral: "var(--clui-neutral)",
    total: "var(--clui-total)",
    forecast: "var(--clui-forecast-bg)",
    seq: (step) => `var(--clui-seq-${Math.max(1, Math.min(7, step))})`,
    seqInk: (step) => `var(--clui-seq-ink-${Math.max(1, Math.min(7, step))})`,
    div: (step) => `var(--clui-div-${step < 0 ? `n${Math.min(3, -step)}` : step > 0 ? `p${Math.min(3, step)}` : "0"})`,
    divInk: (step) => `var(--clui-div-ink-${step < 0 ? `n${Math.min(3, -step)}` : step > 0 ? `p${Math.min(3, step)}` : "0"})`,
};
export function seriesColors(series, highlight) {
    const hl = highlight === undefined ? null : new Set(Array.isArray(highlight) ? highlight : [highlight]);
    const out = {};
    let slot = 0;
    series.forEach((s) => {
        if (s.color)
            out[s.key] = s.color;
        else if (hl)
            out[s.key] = hl.has(s.key) ? color.series(slot++) : color.context;
        else
            out[s.key] = color.series(slot++);
    });
    return out;
}
export function toneOf(delta, favorable = "up") {
    if (delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0 || favorable === "none")
        return "neutral";
    const up = delta > 0;
    return (favorable === "up") === up ? "good" : "bad";
}
export const toneColor = (tone) => (tone === "good" ? color.good : tone === "bad" ? color.bad : color.neutral);
export const toneText = (tone) => tone === "good" ? color.goodText : tone === "bad" ? color.badText : color.ink2;
export const arrowGlyph = (delta) => delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0 ? "" : delta > 0 ? "▲" : "▼";
export const toneWord = (tone) => (tone === "good" ? "favorable" : tone === "bad" ? "unfavorable" : "no change");
