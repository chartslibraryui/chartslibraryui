// CSV files → PowerPoint slides, on this computer. slides.json says which chart goes on which slide and which columns it
// uses; the numbers come straight from the CSV, so nobody (and no AI agent) types them. Nothing is uploaded: the only
// request is the download of the chart script, and `--bundle` removes that one too.
//
//   npx chartslibraryui suggest results.csv --slides     column names, types and ready-made slides
//   npx chartslibraryui slides slides.json               → slides.pptx + slides.check.csv
//
// What this prints is safe to show to an AI agent: column names, row numbers and counts, never the content of a cell.
import fs from "node:fs";
import path from "node:path";
import { csvRows, csvSource, decimalEvidence, oneColumnHint, parseDate, parseNumber } from "./dist/suggest/csv-data.js";
import { buildPptx, CHART_AREA } from "./pptx.mjs";
import { readCsvText } from "./read-csv.mjs";

/** Cells that mean "no value" in reports, in a few languages and in Excel's own error texts. */
const EMPTY = /^(?:|n\/?a|n\/d|null|none|nan|-|–|—|brak|b\/?d|b\.\s?d\.?|k\.\s?a\.?|#n\/a|#n\/d!?|#nv)$/i;
/** Props that name a column with numbers. */
const NUMBER_PROPS = ["y", "value", "actual", "plan", "budget", "forecast", "target", "compare", "from", "to", "low", "high", "open", "close", "volume", "size", "left", "right", "cash", "remaining", "completed", "scope", "count", "progress", "score", "mrr"];
/** Props that name a column with labels or dates. */
const LABEL_PROPS = ["x", "label", "group", "row", "column", "stage", "facet", "lane", "date", "start", "end", "id", "parent", "name", "axis", "predicted", "model", "detail", "period", "status"];
/** Props that hold a list of number columns. */
const NUMBER_LISTS = ["series", "parts", "drivers", "responses", "separate", "states"];
/** On these charts `label` is the name of the measure, not a column. */
const LABEL_IS_TEXT = /^(?:horizontal-|diverging-)?bar-chart$|^dot-plot$|^sparkline$/;
/** Charts that place dates on a time scale themselves. The others get short date labels. */
const TIME_AXIS = /^(?:line|area|step-line|stacked-area|index|candlestick|gantt|timeline)-chart$|^(?:calendar-heatmap|streamgraph)$/;
const TABLE_ROWS = 25;
/** Charts where the same label on several rows is normal. */
const REPEATS = /scatter|histogram|box-plot|violin|strip|ridgeline|heatmap|table|bump|small-multiples|control|uptime/;

/** A label that marks a total row, in the languages of our users. */
const TOTAL = /^(?:grand |sub)?(?:total|sum|razem|suma|łącznie|ogółem|gesamt|summe|insgesamt|totaal|totale|celkem|összesen)(?![a-ząćęłńóśźż])/i;

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const quote = (list) => list.map((v) => JSON.stringify(v)).join(", ");

/** A CSV as text cells, keyed by trimmed header. */
export function readTable(file, cwd, encoding) {
  const raw = readCsvText(file, cwd, encoding);
  const { text, delimiter } = csvSource(raw);
  const [header, ...records] = csvRows([text], delimiter);
  if (!header) throw new Error(`${file} is empty.`);
  const names = header.map((name) => name.trim());
  while (names.length && !names.at(-1)) names.pop(); // Excel leaves empty columns at the end
  if (names.some((name) => !name)) throw new Error(`${file}: column ${names.findIndex((name) => !name) + 1} has no name in the first row.`);
  if (names.length === 1 && /[,;\t|]/.test(names[0])) throw new Error(`${file}: ${oneColumnHint(names[0])}`);
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice) throw new Error(`${file} has two columns called ${JSON.stringify(twice)}. Rename one of them.`);
  const long = records.findIndex((row) => row.slice(names.length).some((cell) => cell.trim()));
  if (long >= 0) throw new Error(`${file}: data row ${long + 1} has more cells than the header. Is there a separator inside a text without quotes?`);
  // The names are printed, so a first row that is clearly data must not pass as names. Years are fine: "Month;2025;2026".
  const odd = names.findIndex((name, i) => name.length > 80 || (!(i > 0 && /^(?:19|20)\d\d$/.test(name)) && (parseNumber(name) !== null || parseDate(name) !== null)));
  if (odd >= 0) throw new Error(`${file}: the first row must be column names, but cell ${odd + 1} looks like data. Add a row with names at the top.`);
  if (!records.length) throw new Error(`${file} has a header but no data rows.`);
  return { file, delimiter, names, rows: records.map((row) => names.map((_, i) => (row[i] ?? "").trim())) };
}

function indexOf(table, name, where) {
  const i = table.names.indexOf(String(name).trim());
  if (i < 0) throw new Error(`${where}: ${table.file} has no column ${JSON.stringify(name)}. Its columns: ${quote(table.names)}.`);
  return i;
}

/**
 * Which sign is the decimal sign in this column: "," or ".". Null when the column has no separators at all.
 * "1.234" alone can be 1234 or 1.234. The other cells and the file's own separator usually settle it; when they don't,
 * this throws instead of guessing, because a wrong guess is wrong by a factor of 1000.
 */
function decimalSign(cells, table, at) {
  const { comma, point, cores } = decimalEvidence(cells);
  if (table.decimal) return table.decimal;
  if (comma && point) throw new Error(`${at} mixes decimal commas and decimal points. Use one of them in the whole column.`);
  if (comma) return ",";
  if (point) return ".";
  const open = cores.filter((s) => /^\d{1,3}[.,]\d{3}$/.test(s));
  if (!open.length) return null;
  if (table.delimiter === ";") return ",";
  if (table.delimiter === "," && open.every((s) => s.includes(","))) return ".";
  throw new Error(`${at}: it isn't clear if the sign before the last three digits is a decimal sign or a thousands separator. Add "decimal": "," or "decimal": "." at the top of slides.json.`);
}

/** "1.234,50 zł" → "1234.50 zł". Null when the digits don't follow the notation, for example "12 34" or "1,23.4". */
function plainNumber(cell, decimal) {
  const core = /\d(?:[\d.,\s\u00a0\u202f'’]*\d)?/.exec(cell);
  if (!core) return null;
  const sign = decimal ?? ".";
  const group = sign === "," ? "[.\\s\\u00a0\\u202f'’]" : "[,\\s\\u00a0\\u202f'’]";
  // groups of three, or the Indian 12,34,567
  const shape = new RegExp(`^(?:\\d+|\\d{1,3}(?:${group}\\d{3})+|\\d{1,2}(?:,\\d{2})+,\\d{3})(?:\\${sign}\\d+)?$`);
  if (!shape.test(core[0])) return null;
  const at = core[0].lastIndexOf(sign);
  const whole = (at < 0 ? core[0] : core[0].slice(0, at)).replace(/\D/g, "");
  const rest = at < 0 ? "" : core[0].slice(at + 1);
  if ((whole + rest).replace(/^0+/, "").length > 15) return null; // more digits than a number can hold: an account number or an id
  return cell.slice(0, core.index) + whole + (rest ? `.${rest}` : "") + cell.slice(core.index + core[0].length);
}

/** One number column. Every filled cell must be a number in the same notation, or this throws with the row numbers. */
export function numberColumn(table, name, where, factor) {
  const i = indexOf(table, name, where);
  const at = where ? `${where}: column ${JSON.stringify(name)}` : `Column ${JSON.stringify(name)}`;
  const cells = table.rows.map((row) => row[i]);
  const decimal = decimalSign(cells.filter((cell) => !EMPTY.test(cell)), table, at);
  const values = [];
  const bad = [];
  const percents = new Set();
  const currencies = new Set();
  cells.forEach((cell, row) => {
    if (EMPTY.test(cell)) return values.push(null);
    const plain = plainNumber(cell, decimal);
    const parsed = plain === null ? null : parseNumber(plain);
    if (!parsed) bad.push(row + 1);
    else {
      percents.add(parsed.percent);
      if (parsed.currency) currencies.add(parsed.currency);
    }
    values.push(parsed ? parsed.value : null);
  });
  if (bad.length) throw new Error(`${at} has ${bad.length} cell${bad.length === 1 ? "" : "s"} that ${bad.length === 1 ? "isn't a number" : "aren't numbers"} in the notation of the column (data row ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? ", …" : ""}). Fix the CSV, or leave the cell empty if the value is missing.`);
  if (percents.size > 1) throw new Error(`${at} has a % sign in some cells only.`);
  if (currencies.size > 1) throw new Error(`${at} mixes currencies (${[...currencies].join(", ")}).`);
  if (factor !== undefined && (typeof factor !== "number" || !Number.isFinite(factor) || factor === 0)) throw new Error(`${at}: "scale" must be a number, for example 1000 or 0.01.`);
  // toPrecision removes the noise of 38.8 / 100, 12.5 * 0.01 and long sums
  const scaled = values.map((v) => (v === null ? null : Number((v * (factor ?? 1)).toPrecision(15))));
  return { values: scaled, percent: percents.has(true), currency: [...currencies][0] };
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
/** A column with dates as ISO days, or null when it isn't a date column. */
function dateColumn(cells, table, at) {
  const filled = cells.filter((cell) => !EMPTY.test(cell));
  if (!filled.length) return null;
  const parts = filled.map((cell) => /^(\d{1,2})([/.-])(\d{1,2})[/.-]\d{2,4}/.exec(cell)).filter(Boolean);
  // 03.04.2026 with dots is day first everywhere. With slashes only a day above 12 shows the order.
  const dayFirst = parts.some((m) => +m[1] > 12 || m[2] === ".");
  const monthFirst = parts.some((m) => +m[3] > 12);
  const day = table.dateOrder ? table.dateOrder === "day" : dayFirst;
  const days = cells.map((cell) => (EMPTY.test(cell) ? null : parseDate(cell, day)));
  if (days.filter((d) => d !== null).length !== filled.length) return null;
  if (parts.length && !table.dateOrder && !dayFirst && !monthFirst)
    throw new Error(`${at}: it isn't clear if the dates start with the day or the month. Add "dateOrder": "day" or "dateOrder": "month" at the top of slides.json.`);
  return days.map((d) => (d === null ? null : isoDay(d)));
}

/** "Jan 2026", "sty 2026", "3 Feb 2026", "Q1 2026": dates as short labels, for charts whose axis isn't a time scale. */
export function dayLabels(days, locale = "en-GB", by) {
  const months = days.every((day) => day === null || day.endsWith("-01"));
  const f = new Intl.DateTimeFormat(locale, { ...(months ? {} : { day: "numeric" }), month: "short", year: "numeric", timeZone: "UTC" });
  return days.map((day) => {
    if (day === null) return null;
    if (by === "year") return day.slice(0, 4);
    if (by === "quarter") return `Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1} ${day.slice(0, 4)}`;
    return f.format(new Date(`${day}T00:00:00Z`));
  });
}

const bucket = (day, by) => {
  if (day === null) return null;
  const [y, m] = day.split("-").map(Number);
  const month = by === "year" ? 1 : by === "quarter" ? Math.floor((m - 1) / 3) * 3 + 1 : m;
  return `${y}-${String(month).padStart(2, "0")}-01`;
};

/** Which columns a slide's props use: number columns, label columns, and problems found on the way. */
export function columnsOf(chart, props) {
  const numbers = new Set();
  const labels = new Set();
  const isLabelProp = (prop) =>
    LABEL_PROPS.includes(prop) ||
    (prop === "actual" && ("predicted" in props || "score" in props)) || // class names, not amounts
    ((prop === "from" || prop === "to") && "value" in props); // flows between groups
  for (const [prop, value] of Object.entries(props)) {
    if (NUMBER_LISTS.includes(prop) && Array.isArray(value)) {
      for (const item of value) numbers.add(isObject(item) ? item.key : item);
    } else if (chart === "correlation-matrix" && prop === "columns") value.forEach((name) => numbers.add(name));
    else if (chart === "table-chart" && prop === "columns") {
      for (const item of value) (isObject(item) && (item.type === "number" || item.format) ? numbers : labels).add(isObject(item) ? item.key : item);
    } else if (prop === "levels" && Array.isArray(value)) value.forEach((name) => labels.add(name));
    else if ((prop === "top" || prop === "bottom") && isObject(value)) numbers.add(value.key);
    else if ((prop === "inner" || prop === "outer") && isObject(value)) [value.lower, value.upper].forEach((name) => numbers.add(name));
    else if (typeof value !== "string") continue;
    else if (prop === "label" && LABEL_IS_TEXT.test(chart)) continue;
    else if (prop === "x" && chart === "scatter-chart") numbers.add(value);
    else if (isLabelProp(prop)) labels.add(value);
    else if (NUMBER_PROPS.includes(prop)) numbers.add(value);
  }
  for (const set of [numbers, labels]) set.delete(undefined);
  return { numbers: [...numbers], labels: [...labels].filter((name) => !numbers.has(name)) };
}

/** The rows for one slide, plus what the check file needs. Throws a readable error instead of drawing wrong numbers. */
export function slideRows(slide, table, where) {
  const props = slide.props ?? {};
  if (slide.splitBy !== undefined) {
    if (!Array.isArray(props.series) || props.series.length !== 1 || typeof props.x !== "string") throw new Error(`${where}: "splitBy" needs a chart with "x" and exactly one column in "series", for example a stacked-bar-chart.`);
    if (slide.groupBy === undefined) slide = { ...slide, groupBy: props.x };
    if (slide.splitBy === slide.groupBy) throw new Error(`${where}: "splitBy" and "groupBy" must be different columns.`);
  }
  const map = slide.map;
  if (map !== undefined && !isObject(map)) throw new Error(`${where}: "map" must be an object, for example {"label": "Step", "value": "Amount"}.`);
  const used = map ? { numbers: [], labels: [] } : columnsOf(slide.chart, props);
  if (map) for (const [field, name] of Object.entries(map)) (["value", "actual", "target", "plan", "size"].includes(field) && !(field === "target" && "source" in map) ? used.numbers : used.labels).push(name);
  if (slide.splitBy !== undefined) used.labels.push(slide.splitBy);
  if (!used.numbers.length && !used.labels.length)
    throw new Error(`${where}: "props" doesn't name any column of ${table.file}. For example "props": {"x": "${table.names[0]}", "series": ["${table.names[1] ?? table.names[0]}"]}.`);

  for (const name of Object.keys(slide.scale ?? {})) {
    indexOf(table, name, where);
    if (!used.numbers.includes(name)) throw new Error(`${where}: "scale" names ${JSON.stringify(name)}, which isn't a number column of this slide.`);
  }
  const isPercent = (format) => format === "percent" || (isObject(format) && format.kind === "percent");
  const ownFormat = (name) => [props.top, props.bottom, ...(props.series ?? []), ...(props.columns ?? [])].find((item) => isObject(item) && item.key === name)?.format;
  const columns = new Map();
  const notes = [];
  for (const name of used.numbers) {
    const column = numberColumn(table, name, where, slide.scale?.[name]);
    const biggest = column.values.reduce((max, v) => (v === null ? max : Math.max(max, Math.abs(v))), 0);
    if ((name.includes("%") || isPercent(ownFormat(name) ?? props.format)) && !column.percent && biggest > 1.5 && slide.scale?.[name] === undefined)
      throw new Error(`${where}: column ${JSON.stringify(name)} has percentages without a % sign, and some are above 1.5 (150%). Charts expect 0.12 for 12%. Add "scale": {${JSON.stringify(name)}: 0.01} to this slide, or 1 if the values are already right.`);
    columns.set(name, column);
  }
  const labels = new Map();
  const dates = [];
  const extra = [slide.groupBy, ...Object.keys(slide.where ?? {})].filter((name) => name !== undefined);
  for (const name of [...used.labels, ...extra]) {
    if (labels.has(name)) continue;
    const i = indexOf(table, name, where);
    const cells = table.rows.map((row) => row[i]);
    const days = dateColumn(cells, table, `${where}: column ${JSON.stringify(name)}`);
    if (days && used.labels.includes(name)) dates.push(name);
    labels.set(name, { cells, values: days ?? cells.map((cell) => (cell === "" ? null : cell)), dates: Boolean(days) });
  }

  // where: keep the rows whose cell is one of the given values
  let keep = table.rows.map((_, i) => i);
  for (const [name, wanted] of Object.entries(slide.where ?? {})) {
    const list = (Array.isArray(wanted) ? wanted : [wanted]).map((v) => String(v).trim());
    keep = keep.filter((i) => list.includes(labels.get(name).cells[i]));
  }
  if (!keep.length) throw new Error(`${where}: no row matches "where".`);
  // A total row in the file would be drawn as one more bar, and counted twice in every sum.
  if (slide.totalRow !== undefined && !["drop", "keep"].includes(slide.totalRow)) throw new Error(`${where}: "totalRow" must be "drop" or "keep".`);
  // Found by its name ("Total", "Razem"), or because the last row is exactly the sum of the rows above it.
  const amounts = used.numbers.filter((name) => !columns.get(name).percent);
  const end = table.rows.length - 1;
  const lastIsSum =
    end >= 2 &&
    amounts.length > 0 &&
    amounts.every((name) => {
      const values = columns.get(name).values;
      const above = values.slice(0, end).reduce((a, b) => a + (b ?? 0), 0);
      return values[end] !== null && above !== 0 && values.slice(0, end).filter((v) => v).length >= 2 && Math.abs(values[end] - above) <= Math.abs(above) * 1e-9 + 0.005;
    });
  const isTotal = (i) => (lastIsSum && i === end) || used.labels.some((name) => TOTAL.test(labels.get(name).cells[i]));
  const totals = map ? [] : keep.filter(isTotal);
  if (totals.length && totals.length < keep.length) {
    if (slide.totalRow === undefined) throw new Error(`${where}: data row ${totals[0] + 1} of ${table.file} looks like a total row. Add "totalRow": "drop" to leave it out, or "keep" if it belongs in the chart.`);
    if (slide.totalRow === "drop") {
      keep = keep.filter((i) => !isTotal(i));
      notes.push(`${totals.length === 1 ? "1 total row" : `${totals.length} total rows`} left out`);
    }
  }

  const get = (name, i) => (columns.has(name) ? columns.get(name).values[i] : labels.get(name).values[i]);
  const names = [...used.labels, ...used.numbers];
  let rows;
  if (slide.groupBy !== undefined) {
    const key = labels.get(slide.groupBy);
    if (slide.by !== undefined && !["month", "quarter", "year"].includes(slide.by)) throw new Error(`${where}: "by" must be month, quarter or year.`);
    if (slide.by && !key.dates) throw new Error(`${where}: "by" needs a date column, and ${JSON.stringify(slide.groupBy)} isn't one. Dates like 2026-01-31 or 31.01.2026 work.`);
    const percent = used.numbers.find((name) => columns.get(name).percent);
    if (percent) throw new Error(`${where}: percentages can't be added up, so "groupBy" doesn't work with ${JSON.stringify(percent)}. Calculate it per group in the CSV first.`);
    const others = used.labels.filter((name) => name !== slide.groupBy);
    const groups = new Map();
    for (const i of keep) {
      const own = slide.by ? bucket(key.values[i], slide.by) : key.values[i];
      const id = JSON.stringify([own, ...others.map((name) => get(name, i))]);
      if (!groups.has(id)) groups.set(id, { ...Object.fromEntries(others.map((name) => [name, get(name, i)])), [slide.groupBy]: own, ...Object.fromEntries(used.numbers.map((name) => [name, null])) });
      const row = groups.get(id);
      for (const name of used.numbers) {
        const v = get(name, i);
        if (v !== null) row[name] = Number(((row[name] ?? 0) + v).toPrecision(15));
      }
    }
    rows = [...groups.values()];
    if (key.dates) rows.sort((a, b) => String(a[slide.groupBy]).localeCompare(String(b[slide.groupBy])));
    notes.push(`${keep.length} rows added up to ${rows.length}`);
    for (const name of used.numbers) {
      const empty = keep.filter((i) => get(name, i) === null).length;
      if (empty) notes.push(`${JSON.stringify(name)}: ${empty} of ${keep.length} cells are empty and left out of the sums`);
    }
  } else {
    if (slide.by) throw new Error(`${where}: "by" only works together with "groupBy".`);
    rows = keep.map((i) => Object.fromEntries(names.map((name) => [name, get(name, i)])));
    const axis = props.x ?? props.label;
    const others = used.labels.filter((name) => name !== axis);
    if (!map && typeof axis === "string" && labels.has(axis) && !others.length && !REPEATS.test(slide.chart)) {
      const different = new Set(rows.map((row) => row[axis])).size;
      if (different < rows.length)
        throw new Error(`${where}: ${JSON.stringify(axis)} has ${rows.length} rows but only ${different} different values, so the chart would draw some of them twice. Add "groupBy": ${JSON.stringify(axis)} to add the rows up, or "where" to pick some rows.`);
    }
  }

  if (!map && /^(?:calendar-)?heatmap$/.test(slide.chart)) {
    const cells = new Set(rows.map((row) => JSON.stringify(used.labels.map((name) => row[name])))).size;
    if (cells < rows.length) throw new Error(`${where}: ${rows.length} rows share only ${cells} cells of the heatmap. Add "groupBy": ${JSON.stringify(used.labels[0])} to add them up.`);
  }

  const summary = used.numbers.map((name) => {
    const values = rows.map((row) => row[name]).filter((v) => v !== null);
    return { name, rows: rows.length, empty: rows.length - values.length, sum: columns.get(name).percent || isPercent(ownFormat(name) ?? props.format) ? null : Number(values.reduce((a, b) => a + b, 0).toPrecision(15)), min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null };
  });
  if (slide.chart === "table-chart" && rows.length > TABLE_ROWS)
    throw new Error(`${where}: the table has ${rows.length} rows, and a slide fits about ${TABLE_ROWS}. Use "groupBy" to add rows up, or "where" to pick some.`);
  for (const { name, empty } of summary) if (empty) notes.push(`${JSON.stringify(name)}: ${empty} empty, shown as missing (not as 0)`);
  let series;
  if (slide.splitBy !== undefined) {
    // one row per order → one column per channel, largest first
    const measure = used.numbers[0];
    const sums = new Map();
    for (const row of rows) {
      const own = row[slide.splitBy] ?? "–";
      sums.set(own, (sums.get(own) ?? 0) + (row[measure] ?? 0));
    }
    if (sums.size > 8) throw new Error(`${where}: ${JSON.stringify(slide.splitBy)} has ${sums.size} different values, too many for one chart. Use a column with at most 8, or pick some with "where".`);
    const own = [...sums].sort((a, b) => b[1] - a[1]).map(([value]) => value);
    // plain keys: a value such as "2026-01" or the name of the x column must not clash with a field
    series = own.map((value, n) => ({ key: `split${n}`, label: String(value) }));
    const wide = new Map();
    for (const row of rows) {
      const x = row[slide.groupBy];
      if (!wide.has(x)) wide.set(x, { [slide.groupBy]: x, ...Object.fromEntries(series.map(({ key }) => [key, null])) });
      wide.get(x)[series[own.indexOf(row[slide.splitBy] ?? "–")].key] = row[measure];
    }
    rows = [...wide.values()];
  }
  if (map) {
    rows = rows.map((row) => Object.fromEntries(Object.entries(map).map(([field, name]) => [field, row[name]])));
    if (slide.kinds) {
      for (const [label, kind] of Object.entries(slide.kinds)) {
        const hit = rows.filter((row) => row.label === label);
        if (!hit.length) throw new Error(`${where}: "kinds" names ${JSON.stringify(label)}, which isn't in ${JSON.stringify(map.label)}.`);
        if (!["total", "subtotal", "step"].includes(kind)) throw new Error(`${where}: "kinds" can be "total", "subtotal" or "step".`);
        for (const row of hit) row.kind = kind;
      }
      // A subtotal is calculated from the steps. If the file has an amount there too, both must agree.
      let running = 0;
      for (const row of rows) {
        if (row.kind === "subtotal") {
          if (typeof row.value === "number" && Math.abs(row.value - running) > Math.max(0.01, Math.abs(running) * 1e-6))
            throw new Error(`${where}: the steps before ${JSON.stringify(row.label)} don't add up to the amount in the file. A step is missing or has the wrong sign. To draw the amount from the file anyway, use "total".`);
          if (typeof row.value === "number") summary[0].sum = Number((summary[0].sum - row.value).toPrecision(15)); // not counted twice in the check file
          row.value = null;
        } else if (typeof row.value === "number") running = row.kind === "total" ? row.value : running + row.value;
      }
    }
  }
  const currency = used.numbers.map((name) => columns.get(name).currency).find(Boolean);
  const mixed = new Set(used.numbers.map((name) => columns.get(name).currency).filter(Boolean));
  if (mixed.size > 1) throw new Error(`${where}: the columns use different currencies (${[...mixed].join(", ")}). Put them on separate slides.`);
  return { rows, summary, notes, currency, percent: used.numbers.length > 0 && used.numbers.every((name) => columns.get(name).percent), dates: dates.filter((name) => name !== slide.splitBy), series };
}

/** Fill in the locale and currency of every number format in the props. */
export function localizeFormats(props, { locale, currency, percent }, where) {
  const spec = (input) => {
    const base = typeof input === "string" ? (input === "compact" ? { kind: "number", compact: true } : input === "currency-compact" ? { kind: "currency", compact: true } : { kind: input }) : { kind: "number", ...input };
    if (base.kind === "currency" && !base.currency) {
      if (!currency) throw new Error(`${where}: which currency? Add "currency": "PLN" (or EUR, USD…) at the top of the file.`);
      base.currency = currency;
    }
    if (locale && !base.locale) base.locale = locale;
    return base;
  };
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk);
    if (!isObject(value)) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /^(?:format|[a-z]+Format)$/.test(k) && (typeof v === "string" || isObject(v)) ? spec(v) : walk(v)]));
  };
  const out = walk(props);
  if (out.format === undefined) out.format = spec(percent ? "percent" : currency ? "currency" : "number");
  return out;
}

const text = (value, name, where) => {
  if (value !== undefined && typeof value !== "string") throw new Error(`${where}: ${JSON.stringify(name)} must be text.`);
  return value;
};
const DECK_KEYS = ["title", "subtitle", "locale", "currency", "font", "words", "decimal", "dateOrder", "slides", "$schema"];
/** Words the charts draw themselves. Other languages: "words" in slides.json. */
const WORDS = {
  pl: { actual: "Wykonanie", plan: "Plan", forecast: "Prognoza", partial: "W toku", target: "Cel", variance: "Odchylenie", favorableVariance: "Odchylenie korzystne", unfavorableVariance: "Odchylenie niekorzystne", increase: "Wzrost", decrease: "Spadek", total: "Suma", subtotal: "Suma częściowa", net: "Netto", change: "Zmiana", share: "Udział", count: "Liczba", median: "Mediana", mean: "Średnia", low: "Min.", high: "Maks.", min: "Min.", max: "Maks.", rank: "Pozycja", of: "z", other: "Pozostałe", value: "Wartość", note: "Uwaga", source: "Źródło", noData: "Brak danych", today: "Dziś", start: "Początek", end: "Koniec", open: "Otwarcie", close: "Zamknięcie", volume: "Wolumen", progress: "Postęp" },
};
/** Props whose legend text defaults to an English word; the column's own name says more. */
const NAMED = ["actual", "plan", "forecast", "target", "compare", "from", "to", "left", "right"];
const SLIDE_KEYS = ["title", "chart", "data", "props", "where", "groupBy", "by", "splitBy", "scale", "map", "kinds", "totalRow", "note", "alt", "text"];
function onlyKeys(object, known, where) {
  const odd = Object.keys(object).find((key) => !known.includes(key));
  if (odd) throw new Error(`${where}: unknown field ${JSON.stringify(odd)}. Known fields: ${known.filter((k) => k !== "$schema").join(", ")}.${known === SLIDE_KEYS ? " Chart options go inside \"props\"." : ""}`);
}

/** Read slides.json and every CSV it names. No browser needed, so this also runs for --dry-run. */
export function planDeck(deck, { cwd, dataDir = cwd, encoding, catalog, pro = false }) {
  if (!isObject(deck) || !Array.isArray(deck.slides) || !deck.slides.length) throw new Error('slides.json needs a "slides" list with at least one slide. Start with: npx chartslibraryui suggest your.csv --slides');
  onlyKeys(deck, DECK_KEYS, "slides.json");
  for (const name of ["title", "subtitle", "locale", "currency", "font"]) text(deck[name], name, "slides.json");
  if (deck.locale) {
    try {
      new Intl.NumberFormat(deck.locale);
    } catch {
      throw new Error(`slides.json: "${deck.locale}" isn't a locale. Examples: pl-PL, de-DE, en-GB.`);
    }
  }
  if (deck.currency && !/^[A-Z]{3}$/.test(deck.currency)) throw new Error('slides.json: "currency" must be a code of three capital letters, for example PLN.');
  if (deck.words !== undefined && !isObject(deck.words)) throw new Error('slides.json: "words" must be an object, for example {"total": "Suma"}.');
  const language = (deck.locale ?? "en").slice(0, 2).toLowerCase();
  const words = { ...WORDS[language], ...deck.words };
  if (deck.decimal !== undefined && ![",", "."].includes(deck.decimal)) throw new Error('slides.json: "decimal" must be "," or ".".');
  if (deck.dateOrder !== undefined && !["day", "month"].includes(deck.dateOrder)) throw new Error('slides.json: "dateOrder" must be "day" or "month".');
  const tables = new Map();
  // Numbers as in PowerPoint, where the title page is slide 1
  const first = deck.title ? 2 : 1;
  return deck.slides.map((slide, i) => {
    const number = i + first;
    if (!isObject(slide)) throw new Error(`Slide ${number} must be an object.`);
    const where = `Slide ${number}${typeof slide.title === "string" && slide.title ? ` (${JSON.stringify(slide.title)})` : ""}`;
    onlyKeys(slide, SLIDE_KEYS, where);
    for (const name of ["title", "note", "alt", "chart", "data", "groupBy", "by", "splitBy"]) text(slide[name], name, where);
    if (!slide.title) throw new Error(`${where} needs a "title".`);
    if (slide.text !== undefined) {
      if (slide.chart) throw new Error(`${where}: use "chart" or "text", not both.`);
      const lines = Array.isArray(slide.text) ? slide.text : [slide.text];
      if (!lines.length || lines.some((line) => typeof line !== "string")) throw new Error(`${where}: "text" must be a list of sentences.`);
      return { kind: "text", number, title: slide.title, text: lines, note: slide.note };
    }
    if (!slide.chart) throw new Error(`${where} needs a "chart" (for example "line-chart") or "text".`);
    const entry = catalog.find((chart) => chart.slug === slide.chart);
    if (!entry) throw new Error(`${where}: there is no chart called ${JSON.stringify(slide.chart)}. All charts: https://chartslibraryui.com/charts`);
    if (entry.tier === "pro" && !pro) throw new Error(`${where}: ${entry.name} is a Pro chart. Put CLUI_TOKEN=clui_… in .env.local and add --pro, or use --bundle with your copy of chartslibraryui-pro.js.`);
    if (slide.props !== undefined && !isObject(slide.props)) throw new Error(`${where}: "props" must be an object.`);
    const props = { ...slide.props };
    if ("data" in props) throw new Error(`${where}: put the file name in "data" next to "chart", not rows inside "props".`);
    let result = { rows: undefined, summary: [], notes: ["numbers come from slides.json, not from a file: check them by hand"], delimiter: "," };
    if (slide.data) {
      const file = path.resolve(dataDir, slide.data);
      if (!tables.has(file)) tables.set(file, { ...readTable(slide.data, dataDir, encoding), file: path.basename(slide.data), decimal: deck.decimal, dateOrder: deck.dateOrder });
      const table = tables.get(file);
      // The check file opens in the user's Excel: ; and decimal commas, or commas and decimal points
      const comma = /,/.test(new Intl.NumberFormat(deck.locale ?? "en-US").format(1.5));
      const delimiter = [",", ";"].includes(table.delimiter) ? table.delimiter : comma ? ";" : ",";
      result = { ...slideRows(slide, table, where), delimiter };
      props.data = result.rows;
      if (result.series) props.series = result.series;
      if (!TIME_AXIS.test(slide.chart)) {
        for (const name of result.dates) {
          const field = slide.map ? Object.keys(slide.map).find((key) => slide.map[key] === name) : name;
          const labels = dayLabels(result.rows.map((row) => row[field]), deck.locale, slide.by);
          result.rows.forEach((row, n) => (row[field] = labels[n]));
        }
      } else if (result.dates.includes(props.x) && props.xType === undefined) props.xType = "time";
      if (slide.by && props.grain === undefined) props.grain = slide.by;
      // Some charts want { key } objects here and some also take names: always pass objects, so both ways of writing work.
      for (const prop of ["series", "parts", "drivers", "states"]) if (Array.isArray(props[prop])) props[prop] = props[prop].map((item) => (typeof item === "string" ? { key: item } : item));
      for (const prop of NAMED) if (table.names.includes(props[prop]) && props[`${prop}Label`] === undefined) props[`${prop}Label`] = props[prop];
    }
    if (Object.keys(words).length) props.words = { ...words, ...props.words };
    // The charts' own notes are English sentences. On other slides only warnings stay; the counts are printed here anyway.
    if (language !== "en" && props.showNotes === undefined) props.showNotes = "warnings";
    const localized = localizeFormats(props, { locale: deck.locale, currency: result.currency ?? deck.currency, percent: result.percent }, where);
    if (!slide.data && slide.props?.format === undefined) delete localized.format;
    return { kind: "chart", number, title: slide.title, note: slide.note, alt: slide.alt ?? `${entry.name}: ${slide.title}`, chart: slide.chart, props: localized, summary: result.summary, notes: result.notes, delimiter: result.delimiter };
  });
}

/** The check file: what each slide drew, to compare with the totals in Excel. Uses the CSV's own separator. */
export function checkCsv(plan) {
  const sep = plan.find((slide) => slide.delimiter)?.delimiter ?? ",";
  const cell = (v) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "number" ? (sep === ";" ? String(v).replace(".", ",") : String(v)) : String(v);
    // a leading = + @ would run as a formula in Excel
    const safe = typeof v === "string" && /^[=+@\t\r-]/.test(s) ? "'" + s : s;
    return /["\r\n]/.test(safe) || safe.includes(sep) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [["Slide", "Title", "Chart", "Column", "Points", "Empty", "Sum", "Lowest", "Highest"]];
  plan.forEach((slide) => {
    for (const s of slide.summary ?? []) lines.push([slide.number, slide.title, slide.chart, s.name, s.rows, s.empty, s.sum, s.min, s.max]);
  });
  return "\uFEFF" + lines.map((line) => line.map(cell).join(sep)).join("\r\n") + "\r\n";
}

/** Layout width in px: 800 px across 12 inches makes 12 px chart text about 13 pt on the slide. */
const WIDTH = 800;
const AREA_HEIGHT = Math.round((WIDTH * CHART_AREA.height) / CHART_AREA.width);

async function drawSlide(renderer, slide, font) {
  const draw = (height, format = "png") =>
    renderer.renderWithInfo({ chart: slide.chart, props: { ...slide.props, ...(height ? { height } : {}) }, format, width: WIDTH, scale: 3, ...(font ? { font } : {}) });
  if (slide.props.height !== undefined) return draw();
  // Fill the slide: measure as SVG (quick), then let the plot grow or shrink by the space that is left.
  const own = await draw(undefined, "svg");
  if (Math.abs(AREA_HEIGHT - own.height) < 12) return draw();
  const probe = await draw(300, "svg").catch(() => null);
  const wanted = probe ? Math.round(300 + AREA_HEIGHT - probe.height) : 0;
  if (wanted < 140) return draw();
  const fitted = await draw(wanted, "svg").catch(() => null);
  return fitted && Math.abs(fitted.height - AREA_HEIGHT) < Math.abs(own.height - AREA_HEIGHT) ? draw(wanted) : draw();
}

function writeFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, data);
  } catch (e) {
    if (["EBUSY", "EPERM", "EACCES"].includes(e.code)) throw new Error(`Can't write ${path.basename(file)}. Is it open in PowerPoint or Excel? Close it and run this again.`);
    throw e;
  }
}

export async function slidesCmd(opts, log = console.log) {
  const file = opts._[0];
  if (!file) throw new Error("Usage: chartslibraryui slides slides.json [--out slides.pptx] [--data-dir <folder>]");
  if (/\.csv$/i.test(file)) throw new Error(`Pass a slides.json file. To get one for this CSV: npx chartslibraryui suggest ${file} --slides`);
  const source = path.resolve(opts.cwd, file);
  let deck;
  try {
    deck = JSON.parse(fs.readFileSync(source, "utf8").replace(/^\uFEFF/, ""));
  } catch (e) {
    throw new Error(e.code === "ENOENT" ? `File not found: ${file}` : `${file} isn't valid JSON: ${e.message.split("\n")[0]}`);
  }
  const out = path.resolve(opts.cwd, opts.out ?? file.replace(/\.json$/i, "") + ".pptx");
  if (!/\.pptx$/i.test(out)) throw new Error("--out must end in .pptx");
  const catalog = opts.catalog ?? JSON.parse(fs.readFileSync(new URL("./dist/suggest/catalog.json", import.meta.url), "utf8"));
  // Data paths are relative to slides.json, unless --data-dir points somewhere else.
  const dataDir = opts.dataDir ? path.resolve(opts.cwd, opts.dataDir) : path.dirname(source);
  const plan = planDeck(deck, { cwd: opts.cwd, dataDir, encoding: opts.encoding, catalog, pro: Boolean(opts.pro || opts.bundle) });

  const describe = (slide) => {
    log(`  ${slide.number}. ${slide.title} (${slide.kind === "chart" ? slide.chart : "text"})`);
    for (const note of slide.notes ?? []) log(`     ${note}`);
  };
  if (opts.dryRun) {
    plan.forEach((slide) => describe(slide));
    log("Everything fits together. Nothing was written (dry run).");
    return { plan };
  }

  const { createRenderer } = opts.renderer ? {} : await import("./render.mjs");
  const renderer = opts.renderer ?? (await createRenderer({ bundle: opts.bundle, pro: opts.pro, cwd: opts.cwd }));
  const font = opts.font ?? deck.font;
  const slides = [];
  const chartNotes = [];
  try {
    if (deck.title) slides.push({ kind: "title", title: deck.title, subtitle: deck.subtitle });
    for (const slide of plan) {
      if (slide.kind === "chart") {
        let image;
        try {
          image = await drawSlide(renderer, slide, font);
        } catch (e) {
          // the chart's own message can quote a cell, so it goes into a local file and not on the screen
          const details = out.replace(/\.pptx$/i, ".error.txt");
          writeFile(details, `Slide ${slide.number} (${slide.chart})\n${e?.message ?? e}\n`);
          throw new Error(`Slide ${slide.number}: ${slide.chart} couldn't be drawn. The reason is in ${path.relative(opts.cwd, details) || details}. It can contain your data, so open it yourself.`);
        }
        if (image.height > AREA_HEIGHT * 2) log(`     The chart on slide ${slide.number} is very tall, so its text will be small. Show fewer rows with "groupBy" or "where".`);
        if (image.warnings?.length) chartNotes.push(slide.number);
        slides.push({ ...slide, image: { data: image.data, width: image.width, height: image.height, alt: slide.alt } });
      } else slides.push(slide);
      describe(slide);
    }
  } finally {
    if (!opts.renderer) await renderer.close();
  }
  const check = out.replace(/\.pptx$/i, ".check.csv");
  writeFile(out, buildPptx(slides, { title: deck.title ?? "Slides", lang: deck.locale, font: font ?? "Arial" }));
  writeFile(check, checkCsv(plan));
  const show = (f) => path.relative(opts.cwd, f) || f;
  if (chartNotes.length) log(chartNotes.length === 1 ? `The chart on slide ${chartNotes[0]} has a note about the data under it. Read it on the slide.` : `The charts on slides ${chartNotes.join(", ")} have a note about the data under them. Read it on the slides.`);
  log(`wrote ${show(out)} (${slides.length} slide${slides.length === 1 ? "" : "s"})`);
  log(`wrote ${show(check)} (sums per slide: compare them with your file)`);
  return { plan, out, check };
}
