import { rankCharts } from "./chart-search.js";
import { csvRows, csvSource, inferCsv, oneColumnHint, parseDate, parseNumber } from "./csv-data.js";
export const SUGGEST_ROWS = 2_000;
export function readSuggestionSample(chunks) {
    const source = chunks[Symbol.iterator]();
    const prefix = [];
    let length = 0;
    let more = true;
    while (length < 8_000 || !/\S[^\r\n]*[\r\n]/.test(prefix.join(""))) {
        const next = source.next();
        if (next.done) {
            more = false;
            break;
        }
        prefix.push(next.value);
        length += next.value.length;
    }
    const { text: head, delimiter } = csvSource(prefix.join(""), more);
    function* input() {
        yield head;
        for (let next = source.next(); !next.done; next = source.next())
            yield next.value;
    }
    const records = csvRows(input(), delimiter);
    const headerRow = records.next();
    if (headerRow.done)
        throw new Error("The CSV is empty.");
    const names = headerRow.value.map((name) => name.trim());
    while (names.length > 2 && !names.at(-1))
        names.pop();
    const isData = (name, i) => !(i > 0 && /^(?:19|20)\d\d$/.test(name)) && (parseNumber(name) !== null || parseDate(name) !== null);
    if (names.some((name, i) => !name || isData(name, i)) || new Set(names).size !== names.length) {
        throw new Error("The CSV needs a header row with unique, nonempty column names before the data.");
    }
    if (names.length === 1)
        throw new Error("The CSV needs at least two columns. " + oneColumnHint(names[0]));
    const rows = [];
    for (const row of records) {
        if (row.slice(names.length).some((cell) => cell.trim()))
            throw new Error("A CSV row has more cells than the header. Is there a separator inside a text or number without quotes?");
        rows.push(row.slice(0, names.length));
        if (rows.length === SUGGEST_ROWS)
            break;
    }
    if (rows.length === 0)
        throw new Error("The CSV has headers but no data rows.");
    return inferCsv(headerRow.value.slice(0, names.length), rows, delimiter, {
        truncated: rows.length === SUGGEST_ROWS,
        numberThreshold: 0.8,
        preserveHeader: true,
    });
}
const headerWords = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
export function suggestionColumnKind(column) {
    if (column.isId || /\b(?:id|sku|zip|postal|isbn|ean|code)\b/i.test(headerWords(column.name)))
        return "id";
    if (column.kind === "date")
        return "date";
    if (column.kind === "number")
        return column.fmt === "percent" ? "percentage" : "number";
    return "category";
}
const js = (value) => JSON.stringify(value).replace(/[\u2028\u2029]/g, (char) => char === "\u2028" ? "\\u2028" : "\\u2029");
const attribute = (prop, value) => prop + "={" + js(value) + "}";
const field = (column) => js(column.name);
const format = (column) => attribute("format", column.fmt === "currency" && column.currency && column.currency !== "USD"
    ? { kind: "currency", currency: column.currency }
    : column.fmt ?? "number");
const COUNT_NAME = /\b(?:count|users|customers|orders|units|headcount|visits|sessions|signups|tickets|qty|quantity)\b/i;
const COMPARISON_NAME = /\b(?:budget|plan|target|forecast|prior|last year|py|ly)\b/i;
const COST_NAME = /\b(?:costs?|spend|expenses?|opex)\b/i;
export function unitOf(column) {
    if (column.fmt === "percent")
        return "percent";
    if (column.fmt === "currency")
        return column.currency ?? "USD";
    return COUNT_NAME.test(headerWords(column.name)) ? "count" : "number";
}
export function sameUnit(a, b) {
    const ua = unitOf(a), ub = unitOf(b);
    if (ua === ub)
        return true;
    if (ua === "percent" || ub === "percent")
        return false;
    return ua === "number" || ub === "number";
}
const unitLabel = (unit) => unit === "number" ? "plain numbers" : unit === "count" ? "counts" : unit;
export function suggestCharts(parsed, catalog) {
    const { columns, rows } = parsed;
    const labels = columns.filter((column) => suggestionColumnKind(column) === "category");
    const measures = columns.filter((column) => {
        const kind = suggestionColumnKind(column);
        return kind === "number" || kind === "percentage";
    });
    const date = columns.find((column) => suggestionColumnKind(column) === "date");
    const group = labels.find((column) => column.distinct > 1) ?? labels[0];
    const axis = date ?? group;
    const find = (pool, pattern) => pool.find((column) => pattern.test(headerWords(column.name)));
    const comparisons = measures.filter((column) => COMPARISON_NAME.test(headerWords(column.name)));
    const mains = measures.filter((column) => !comparisons.includes(column));
    const actual = find(mains, /\bactuals?\b/i);
    let pair;
    for (const plan of comparisons) {
        const same = mains.filter((column) => sameUnit(column, plan));
        const near = (column) => Math.abs(columns.indexOf(column) - columns.indexOf(plan));
        const main = actual && same.includes(actual) ? actual : same.sort((a, b) => near(a) - near(b))[0];
        if (main) {
            pair = { main, plan };
            break;
        }
    }
    const measure = pair?.main ?? actual ?? mains[0] ?? measures[0];
    const plan = pair?.plan;
    const unitNote = measure ? comparisons.filter((column) => !sameUnit(column, measure)).map((column) => " " + column.name + " is in " + unitLabel(unitOf(column)) + " and " + measure.name + " in " + unitLabel(unitOf(measure)) +
        ", so they aren't compared.").join("") : "";
    const stage = find(labels, /\b(?:stage|step|phase)\b/i);
    const cohort = find(columns, /\bcohort\b/i);
    const period = find(columns.filter((column) => column !== cohort), /\b(?:age|period|months? since|month index|elapsed|months?)\b/i);
    const retention = find(measures, /\b(?:retention|retained|rate|percent|pct)\b/i);
    const periodColumns = new Map();
    for (const column of measures) {
        const match = /^(?:m|w|month|week|period)[ _-]*(\d+)$/i.exec(column.name.trim());
        if (match && Number(match[1]) <= 120)
            periodColumns.set(Number(match[1]), column);
    }
    const choices = new Map();
    const add = (slug, why, props, prep) => choices.set(slug, { slug, why, props, prep });
    const comparable = measure ? [...new Set([measure, ...(plan ? [plan] : []), ...measures])]
        .filter((column) => sameUnit(column, measure)) : [];
    const series = attribute("series", comparable.slice(0, 4).map(({ name }) => name));
    const tableColumns = columns.slice(0, 8).map((column) => ({
        key: column.name,
        label: column.name,
        ...(measures.includes(column) ? { type: "number", format: column.fmt } : {}),
    }));
    add("table-chart", "Shows the original rows with " + (columns.length > 8 ? "the first eight columns." : "their columns together."), "data={rows} " + attribute("columns", tableColumns));
    if (measure) {
        add("histogram", "Shows how " + field(measure) + " is spread across the sample.", "data={rows} " + attribute("value", measure.name) + " " + format(measure));
    }
    if (date && measure) {
        const props = "data={rows} " + attribute("x", date.name) + ' xType="time" ' + series + " " + format(measure);
        add("line-chart", plan ? "Shows " + field(measure) + " and " + field(plan) + " over time by " + field(date) + "."
            : "Shows change over time by " + field(date) + ".", props);
        add("area-chart", "Shows the level of " + field(measure) + " over time.", props);
    }
    if (group && measure) {
        add("horizontal-bar-chart", "Compares " + field(measure) + " by " + field(group) + ".", "data={rows} " + attribute("x", group.name) + " " + attribute("y", measure.name) + " " + format(measure));
    }
    if (axis && comparable.length >= 2) {
        const time = axis === date ? ' xType="time"' : "";
        const keys = plan ? [measure.name, plan.name] : comparable.slice(0, 4).map(({ name }) => name);
        add("grouped-bar-chart", "Compares " + keys.map(js).join(" and ") + " side by side.", "data={rows} " + attribute("x", axis.name) + time + " " + attribute("series", keys) + " " + format(measure));
    }
    if (measures.length >= 2) {
        const [x, y] = measures;
        add("scatter-chart", "Shows how " + field(x) + " and " + field(y) + " move together.", "data={rows} " + attribute("x", x.name) + " " + attribute("y", y.name));
    }
    if (axis && pair) {
        const { main } = pair;
        const cost = COST_NAME.test(headerWords(main.name)) || COST_NAME.test(headerWords(pair.plan.name)) ? ' favorable="down"' : "";
        add("variance-chart", "Shows " + field(main) + ", " + field(pair.plan) + " and the difference for each " + field(axis) + ".", "data={rows} " + attribute("x", axis.name) + " " + attribute("actual", main.name) + " " + attribute("plan", pair.plan.name) + cost + " " + format(main));
        if (date && catalog.some((chart) => chart.slug === "actual-vs-forecast-chart")) {
            const role = /\bforecast\b/i.test(headerWords(pair.plan.name)) ? "forecast" : "plan";
            add("actual-vs-forecast-chart", "Draws " + field(main) + " against " + field(pair.plan) + " over time.", "data={rows} " + attribute("x", date.name) + " " + attribute("actual", main.name) + " " + attribute(role, pair.plan.name) + " " + format(main));
        }
    }
    if (stage && measure) {
        const values = rows.map((row) => row[measure.key]);
        if (values.every((value) => typeof value === "number" && value >= 0) && values[0] !== 0) {
            add("funnel-chart", "Shows change between steps in the order of " + field(stage) + ".", "data={rows} " + attribute("stage", stage.name) + " " + attribute("value", measure.name) + " " + format(measure));
        }
    }
    if (cohort && period && retention && cohort !== retention && period !== retention) {
        add("heatmap", "Compares " + field(retention) + " across cohorts and periods.", "data={rows} " + attribute("row", cohort.name) + " " + attribute("column", period.name) + " " + attribute("value", retention.name) + " " + format(retention));
        const validPeriods = rows.every((row) => {
            const value = row[period.key];
            return value !== null && /^\d+$/.test(String(value)) && Number(value) <= 120;
        });
        if (validPeriods) {
            const prep = [
                "const groups = new Map();",
                "for (const row of rows) {",
                "  const label = String(row[" + field(cohort) + "]);",
                "  if (!groups.has(label)) groups.set(label, []);",
                "  groups.get(label)[Number(row[" + field(period) + "])] = row[" + field(retention) + "] ?? null;",
                "}",
                "const cohorts = [...groups].map(([cohort, values]) => ({ cohort, values: Array.from(values, v => v ?? null) }));",
            ].join("\n");
            add("cohort-heatmap", "Aligns " + field(retention) + " by the number of periods since each cohort started.", "data={cohorts} " + format(retention), prep);
        }
    }
    else if (cohort && periodColumns.size >= 2) {
        const mapping = Array.from({ length: Math.max(...periodColumns.keys()) + 1 }, (_, i) => periodColumns.get(i)?.name ?? null);
        const example = periodColumns.values().next().value;
        const prep = "const periodColumns = " + js(mapping) + ";\n" +
            "const cohorts = rows.map(row => ({ cohort: String(row[" + field(cohort) + "]), " +
            "values: periodColumns.map(key => key === null ? null : row[key] ?? null) }));";
        add("cohort-heatmap", "Puts the period columns in order for each " + field(cohort) + ".", "data={cohorts} " + format(example), prep);
        add("heatmap", "Shows the same period values in a grid.", 'data={cells} row="cohort" column="period" value="value" ' + format(example), prep + "\nconst cells = cohorts.flatMap(({ cohort, values }) => values.map((value, period) => ({ cohort, period, value })));");
    }
    if (choices.size < 3) {
        const key = group ?? date ?? columns[0];
        const prep = [
            "const counts = new Map();",
            "for (const row of rows) {",
            "  const label = String(row[" + field(key) + "] ?? 'Missing');",
            "  counts.set(label, (counts.get(label) ?? 0) + 1);",
            "}",
            "const countsByLabel = [...counts].map(([label, count]) => ({ label, count }));",
        ].join("\n");
        if (!choices.has("horizontal-bar-chart"))
            add("horizontal-bar-chart", "Counts rows by " + field(key) + ".", 'data={countsByLabel} x="label" y="count" format="integer"', prep);
        add("donut-chart", "Shows each " + field(key) + " as a share of the rows.", 'data={countsByLabel} label="label" value="count" format="integer"', prep);
    }
    const query = choices.has("cohort-heatmap") || choices.has("heatmap") ? "cohort retention heatmap"
        : stage && choices.has("funnel-chart") ? "conversion funnel ordered stages"
            : pair && axis ? "budget vs actual variance"
                : date && measure ? "monthly " + measure.name + " trend over time"
                    : group && measure ? "ranking by category " + measure.name
                        : measure ? "distribution spread of " + measure.name
                            : "table and breakdown by category";
    const eligible = catalog.filter((chart) => choices.has(chart.slug));
    const ranked = rankCharts(eligible, query, eligible.length);
    let ordered = [...new Set([...ranked, ...eligible])];
    if (pair) {
        const { main, plan: comparison } = pair;
        const first = ["variance-chart", "actual-vs-forecast-chart", date ? "line-chart" : "grouped-bar-chart"];
        const both = (chart) => {
            const props = choices.get(chart.slug).props;
            return props.includes(js(main.name)) && props.includes(js(comparison.name));
        };
        const rank = (chart) => first.includes(chart.slug) ? first.indexOf(chart.slug) : both(chart) ? 3 : 4;
        ordered = ordered.map((chart, i) => ({ chart, i })).sort((a, b) => rank(a.chart) - rank(b.chart) || a.i - b.i).map(({ chart }) => chart);
    }
    const selected = ordered.slice(0, 3);
    if (!selected.some((chart) => chart.tier === "free")) {
        const free = ordered.find((chart) => chart.tier === "free");
        if (free)
            selected[2] = free;
    }
    return selected.map((chart, index) => {
        const choice = choices.get(chart.slug);
        const jsx = "<" + chart.component + " " + choice.props + " />";
        return { chart, why: choice.why + (index === 0 ? unitNote : ""), code: choice.prep ? choice.prep + "\n" + jsx : jsx };
    });
}
