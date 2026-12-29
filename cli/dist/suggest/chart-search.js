const stem = (w) => w.replace(/(ing|ed|es|s)$/, "");
const tokens = (text) => text.toLowerCase().split(/[^a-z0-9&%]+/).filter(Boolean).map(stem);
const STOP = new Set(["a", "an", "the", "of", "for", "and", "or", "to", "chart", "charts", "graph", "show", "with", "by", "in", "my", "per", "i", "want", "need", "we", "our", "how", "is", "are", "it", "on", "this", "that", "what", "which", "me", "do", "can", "you", "should", "use", "using", "like", "make", "see"]);
const TIME = /\b(over time|trend|trends|history|monthly|daily|weekly|quarterly|yearly|per month|by month|by day|by week)\b/;
const SPECIALIZED_TREND = /\b(vs|versus|against|variance|budget|plan|forecast\w*|goal|target|retention|cohort|index|rank\w*|stack\w*|breakdown|share|split|composition|candlestick|ohlc|volume|uptime|heatmap|funnel|distribution|correlat\w*)\b/;
const INTENTS = [
    [/\b(drop ?offs?|drop out|dropping|funnel|conversion|leak)\b/, { "funnel-chart": 10, "sankey-chart": 3 }],
    [/\b(los(e|es|ing)|lost)\b.*\b(customers?|users?|leads?|visitors?|signups?|people|deals?)\b|\b(customers?|users?|leads?|visitors?|people|deals?)\b.*\b(los(e|es|ing)|lost)\b/, { "funnel-chart": 14, "sankey-chart": 8, "cohort-heatmap": 4 }],
    [/\b(share|split|breakdown|composition|part of|proportion|makeup|make up)\b/, { "donut-chart": 20, "treemap": 6, "pie-chart": 5, "waffle-chart": 3 }],
    [/\b(distribution|spread|histogram|how .* (are|is) spread)\b/, { "histogram": 8, "box-plot": 4, "violin-plot": 2 }],
    [/\bby (region|country|countries|product|products|team|teams|channel|channels|category|categories|department|departments|customer|customers|plan|plans|store|stores|rep|reps|source|sources)\b/, { "horizontal-bar-chart": 7, "bar-chart": 5 }],
    [/\b(correlat\w*|relationship) between\b|\bbetween \w+(?: \w+)? and \w+/, { "scatter-chart": 9 }],
    [/\b(target|goal|quota|plan vs|vs plan)\b/, { "bullet-chart": 5, "target-bar-chart": 4, "pacing-chart": 3 }],
    [/\b(ranking|rank|top \d+|top ten|leaderboard|biggest|largest)\b/, { "horizontal-bar-chart": 6, "lollipop-chart": 3 }],
    [/\b(kpi|headline number|big number|single number|metric card)\b/, { "kpi-tile": 8, "kpi-row": 5 }],
    [/\b(allocation|allocated|weights?|asset class(es)?|holdings|exposure|portfolio mix)\b/, { "donut-chart": 18, "treemap": 10, "waffle-chart": 4, "stacked-bar-chart": 3 }],
    [/\b(actuals?)\b.*\b(budget|plan|target|forecast)\b|\b(budget|plan)\b.*\b(actuals?)\b|\bvariance\b|\bp ?& ?l\b/, { "variance-chart": 8, "budget-vs-actual-board": 6, "grouped-bar-chart": 5, "diverging-bar-chart": 4, "target-bar-chart": 3, "index-chart": -6 }],
];
const CLASSIFIER = /\b(predict\w*|classif\w*|model|confusion|true positive|false positive|precision|recall|accuracy)\b/;
export const UNSUPPORTED = [
    [
        /\b(maps?|choropleth|geographic|geo|world map)\b/,
        "There is no map chart in ChartslibraryUI. For values by country or region, a ranked horizontal bar chart (`horizontal-bar-chart`) reads more precisely than a map; use a dedicated map library if the geography itself matters.",
    ],
    [/\b(3d|three.dimensional|surface plot)\b/, "There are no 3D charts in ChartslibraryUI (they distort values). Use a heatmap for a value over two dimensions, or small multiples."],
    [
        /\b(network graph|force.directed|node.link)\b/,
        "There is no network graph in ChartslibraryUI. For flows between groups use `sankey-chart` or `chord-chart`; for hierarchies `org-chart` or `treemap`.",
    ],
];
export function unsupportedNote(query) {
    const lower = query.toLowerCase();
    return UNSUPPORTED.find(([re]) => re.test(lower))?.[1] ?? null;
}
function score(c, words, phrases, timeAsked) {
    const fields = [
        [c.name, 6],
        [c.slug.replace(/-/g, " "), 5],
        [c.keywords.join(" | "), 4],
        [c.summary, 3],
        [c.useFor.join(" | "), 3],
        [c.categoryName, 2],
        [c.description ?? "", 1],
    ].map(([text, weight]) => [new Set(tokens(text)), text.toLowerCase(), weight]);
    let s = 0;
    for (const w of words) {
        const sw = stem(w);
        let hit = 0;
        for (const [set, text, weight] of fields)
            if (set.has(sw) || (sw.length >= 5 && text.includes(sw)))
                hit = Math.max(hit, weight);
        s += hit;
    }
    for (const ph of phrases) {
        let hit = 0;
        for (const [, text, weight] of fields)
            if (text.includes(ph))
                hit = Math.max(hit, weight);
        s += hit;
    }
    if (timeAsked && c.category === "trend")
        s += 3;
    return s;
}
function scored(items, query) {
    const lower = query.toLowerCase();
    const all = lower.split(/[^a-z0-9&%]+/).filter(Boolean);
    const words = all.filter((w) => !STOP.has(w));
    if (!words.length)
        return null;
    const phrases = all.slice(1).map((w, i) => `${all[i]} ${w}`).filter((ph) => !ph.split(" ").every((w) => STOP.has(w)));
    const timeAsked = TIME.test(lower);
    const genericTrend = timeAsked && !SPECIALIZED_TREND.test(lower);
    const bonus = genericTrend ? { "line-chart": 15, "area-chart": 5 } : {};
    for (const [re, boosts] of INTENTS)
        if (re.test(lower))
            for (const [slug, b] of Object.entries(boosts))
                bonus[slug] = (bonus[slug] ?? 0) + b;
    return items
        .map((c) => ({ c, s: score(c, words, phrases, timeAsked) + (bonus[c.slug] ?? 0) - (c.slug === "confusion-matrix" && !CLASSIFIER.test(lower) ? 12 : 0) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s);
}
export function rankCharts(items, query, limit = 8) {
    return (scored(items, query) ?? []).slice(0, limit).map((x) => x.c);
}
export function filterCharts(items, query) {
    if (!query.trim())
        return [...items];
    const r = scored(items, query);
    if (r === null)
        return [...items];
    if (!r.length)
        return [];
    const floor = r[0].s / 3;
    return r.filter((x) => x.s >= floor).map((x) => x.c);
}
