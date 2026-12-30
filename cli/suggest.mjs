import fs from "node:fs";
import path from "node:path";
import { readCsvText } from "./read-csv.mjs";
import { numberColumn, readTable, slideRows } from "./slides.mjs";
import { readSuggestionSample, suggestCharts, suggestionColumnKind } from "./dist/suggest/csv-suggest.js";

/** A JSX suggestion's props as JSON, for slides.json. Null when the chart needs code to reshape the rows first. */
export function propsFromJsx(code) {
  const jsx = /^<[A-Za-z]+ data=\{rows\} ([^\n]*) \/>$/.exec(code);
  if (!jsx) return null;
  const props = {};
  let rest = jsx[1];
  while (rest) {
    const name = /^([A-Za-z]+)=/.exec(rest);
    if (!name) return null;
    rest = rest.slice(name[0].length);
    let raw;
    if (rest[0] === '"') raw = /^"[^"]*"/.exec(rest)?.[0];
    else {
      // {JSON}: take the shortest prefix that parses, so braces inside column names are safe
      for (let end = rest.indexOf("}"); end > 0; end = rest.indexOf("}", end + 1)) {
        try {
          props[name[1]] = JSON.parse(rest.slice(1, end));
          raw = rest.slice(0, end + 1);
          break;
        } catch {
          // a longer prefix
        }
      }
    }
    if (!raw) return null;
    if (raw[0] === '"') props[name[1]] = raw.slice(1, -1);
    rest = rest.slice(raw.length).trimStart();
  }
  return props;
}

/** Every CSV in a folder, for an agent that isn't allowed to list the data folder itself. */
function suggestFolder(folder, cwd, log, opts) {
  const names = fs.readdirSync(path.resolve(cwd, folder)).sort();
  const files = names.filter((name) => /\.(?:csv|tsv)$/i.test(name) && !/\.check\.csv$/i.test(name));
  const excel = names.filter((name) => /\.xlsx?$/i.test(name) && !name.startsWith("~$"));
  const at = (name) => folder.replace(/[\\/]+$/, "").replace(/\\/g, "/") + "/" + name;
  if (excel.length) log("Excel files can't be read: " + excel.map(at).join(", ") + ". Save each sheet as CSV UTF-8.");
  if (!files.length) throw new Error(`No CSV files in ${folder}.`);
  log(files.length + (files.length === 1 ? " CSV file: " : " CSV files: ") + files.map(at).join(", "));
  for (const name of files) {
    log("\n== " + at(name) + " ==");
    try {
      suggestFile(at(name), cwd, log, opts);
    } catch (e) {
      log("error: " + e.message);
    }
  }
}

export function suggestFile(file, cwd, log = console.log, { slides = false, encoding } = {}) {
  if (slides && fs.statSync(path.resolve(cwd, file), { throwIfNoEntry: false })?.isDirectory()) return suggestFolder(file, cwd, log, { slides, encoding });
  const sample = readSuggestionSample([readCsvText(file, cwd, encoding)]);

  const catalog = JSON.parse(fs.readFileSync(new URL("./dist/suggest/catalog.json", import.meta.url), "utf8"));
  log("Sampled " + sample.rows.length + (sample.rows.length === 1 ? " row." : " rows.") +
    (sample.truncated ? " Reached the 2,000-row sample limit." : ""));
  log("Columns: " + sample.columns.map((column) => JSON.stringify(column.name) + " (" + suggestionColumnKind(column) + ")").join(", "));
  const named = (kind) => sample.columns.filter((column) => suggestionColumnKind(column) === kind).map((column) => JSON.stringify(column.name));
  const percentages = named("percentage");
  const amounts = named("number");
  if (percentages.length && amounts.length)
    log(percentages.join(", ") + (percentages.length === 1 ? " is a percentage" : " are percentages") + ", so the charts below never put " +
      (percentages.length === 1 ? "it" : "them") + " on the same axis as " + amounts.join(", ") + ".");
  if (slides) {
    const table = readTable(file, cwd, encoding);
    // Only a currency that is written in the cells: the name of a column is no proof.
    const written = (column) => {
      try {
        return numberColumn(table, column.name, "").currency;
      } catch {
        return undefined;
      }
    };
    const needsScale = (column) => {
      if (column.kind !== "number" || !column.name.includes("%")) return false;
      try {
        const { percent, values } = numberColumn(table, column.name, "");
        return !percent && values.some((value) => Math.abs(value ?? 0) > 1.5);
      } catch {
        return false;
      }
    };
    // Column names, types and counts only: this output is safe to share with an AI agent.
    for (const column of sample.columns) {
      const missing = sample.rows.flatMap((row, i) => (row[column.key] === null ? [i + 1] : []));
      const empty = missing.length;
      log("  " + JSON.stringify(column.name.trim()) + ": " + suggestionColumnKind(column) + (column.kind === "number" && written(column) ? " (" + written(column) + ")" : "") +
        ", " + column.distinct + " different values" + (empty ? ", " + empty + " empty" + (empty <= 3 ? " (data row " + missing.join(", ") + " of " + sample.rows.length + ")" : "") : "") +
        (needsScale(column) ? ". Written without a % sign: use it with \"scale\": {" + JSON.stringify(column.name.trim()) + ": 0.01}" : ""));
    }
    log("\nReady for the \"slides\" list in slides.json. Write your own titles:");
    for (const { chart, why, code } of suggestCharts(sample, catalog)) {
      const props = propsFromJsx(code);
      if (!props) continue;
      const slide = { title: chart.name, chart: chart.slug, data: file, props };
      let reason = "";
      const fits = () => {
        try {
          slideRows(slide, table, "");
          return true;
        } catch (e) {
          reason = e.message;
          if (!/looks like a total row/.test(e.message)) return false;
          slide.totalRow = "drop";
          return fits();
        }
      };
      if (!fits()) {
        // several rows per label or day: add them up, and leave out what still doesn't fit (percentages, mixed units)
        const axis = props.x ?? props.label;
        slide.groupBy = axis;
        if (sample.columns.some((column) => column.name.trim() === axis && column.kind === "date")) slide.by = "month";
        if (!fits()) {
          log("\n" + chart.name + ": not ready yet." + reason.replace(/^:/, ""));
          continue;
        }
      }
      log("\n" + chart.name + " (" + (chart.tier === "pro" ? "Pro" : "Free") + "). " + why);
      log(JSON.stringify(slide));
    }
    return;
  }
  log("In the snippets, rows contains your parsed CSV with these column names. Use numbers or null for measures and fractions for percentages.");
  for (const [index, { chart, why, code }] of suggestCharts(sample, catalog).entries()) {
    const pro = chart.tier === "pro";
    log("\n" + (index + 1) + ". " + chart.name + " (" + (pro ? "Pro" : "Free") + ")");
    log("   " + why);
    log("   npx chartslibraryui add " + chart.slug + (pro ? " --from ./chartslibraryui-pro" : ""));
    log(code.split("\n").map((line) => "   " + line).join("\n"));
  }
}
