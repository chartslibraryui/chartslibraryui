import fs from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import { readSuggestionSample, suggestCharts, suggestionColumnKind } from "./dist/suggest/csv-suggest.js";

const MAX_BYTES = 50 * 1024 * 1024;

function* readChunks(fd) {
  const decoder = new StringDecoder("utf8");
  const buffer = Buffer.alloc(64 * 1024);
  let total = 0;
  for (let size = fs.readSync(fd, buffer, 0, buffer.length, null); size > 0;
    size = fs.readSync(fd, buffer, 0, buffer.length, null)) {
    total += size;
    if (total > MAX_BYTES) throw new Error("The CSV is over 50 MB.");
    yield decoder.write(buffer.subarray(0, size));
  }
  yield decoder.end();
}

export function suggestFile(file, cwd, log = console.log) {
  if (/^(?:[a-z][a-z0-9+.-]*:\/\/|[\\/]{2})/i.test(file)) {
    throw new Error("Pass a local CSV file path.");
  }

  const source = path.resolve(cwd, file);
  const stat = fs.statSync(source);
  if (!stat.isFile()) throw new Error("Pass a regular CSV file.");
  if (stat.size > MAX_BYTES) throw new Error("The CSV is over 50 MB.");
  const fd = fs.openSync(source, "r");
  let sample;
  try {
    sample = readSuggestionSample(readChunks(fd));
  } finally {
    fs.closeSync(fd);
  }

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
  log("In the snippets, rows contains your parsed CSV with these column names. Use numbers or null for measures and fractions for percentages.");
  for (const [index, { chart, why, code }] of suggestCharts(sample, catalog).entries()) {
    const pro = chart.tier === "pro";
    log("\n" + (index + 1) + ". " + chart.name + " (" + (pro ? "Pro" : "Free") + ")");
    log("   " + why);
    log("   npx chartslibraryui add " + chart.slug + (pro ? " --from ./chartslibraryui-pro" : ""));
    log(code.split("\n").map((line) => "   " + line).join("\n"));
  }
}
