import { describe, expect, it } from "vitest";
import { formatValue, formatDelta, formatChange, formatShare, tickFormatter, formatDate, labelFormatter } from "../charts/core/format";
import { linearScale, niceTicks, valueDomain, bandScale, timeTicks, sequentialStep, divergingStep } from "../charts/core/scale";
import { linePath, areaPath, segments, isolatedPoints, barPath, arcPath } from "../charts/core/path";
import { checkRows, column, parseDate, readNum, toCSV, quantile, extent, hasError } from "../charts/core/data";
import { seriesColors, toneOf } from "../charts/core/color";
import { squarify } from "../charts/treemap";
import { binValues } from "../charts/histogram";
import { linearFit } from "../charts/scatter-chart";
import { boxStats } from "../charts/box-plot";

const MINUS = "−";

describe("formatValue", () => {
  it("compacts at 10,000 outside tables", () => {
    expect(formatValue(1234, "number")).toBe("1,234");
    expect(formatValue(18_420_000, "currency")).toBe("$18.4M");
    expect(formatValue(18_420_000, "currency", { context: "table" })).toBe("$18,420,000");
  });
  it("writes zero plainly", () => {
    expect(formatValue(0, "currency")).toBe("$0");
    expect(formatValue(0, "percent")).toBe("0%");
    expect(formatValue(0, "number")).toBe("0");
  });
  it("uses a true minus sign", () => {
    expect(formatValue(-5000, "currency")).toBe(`${MINUS}$5,000`);
    expect(formatValue(-0.12, "percent")).toContain(MINUS);
  });
  it("treats percent values as fractions", () => {
    expect(formatValue(0.125, { kind: "percent", decimals: 1 })).toBe("12.5%");
  });
  it("never re-compacts magnitude units", () => {
    const s = formatValue(1000, { kind: "currency", unit: "m" });
    expect(s).toMatch(/1,000/);
    expect(s).not.toMatch(/K/);
  });
  it("does not collapse tiny values to zero", () => {
    expect(formatValue(0.00012, "number")).not.toMatch(/^0(\.0+)?$/);
  });
  it("writes missing as an en dash", () => {
    expect(formatValue(null, "currency")).toBe("–");
    expect(formatValue(Number.NaN, "currency")).toBe("–");
  });
  it("supports signed and custom functions", () => {
    expect(formatValue(2.3, { kind: "number", decimals: 1, signed: true })).toBe("+2.3");
    expect(formatValue(5, (v) => `${v}°C`)).toBe("5°C");
  });
  it("handles extremes without scientific notation", () => {
    expect(formatValue(4.2e12, "currency")).toMatch(/^\$4\.2T$|^\$4,200B$|^\$4\.2 ?T/);
    expect(formatValue(1e18, "number")).not.toMatch(/e\+/);
  });
});

describe("delta, change and share", () => {
  it("writes percent differences in points", () => {
    expect(formatDelta(0.024, "percent")).toBe("+2.4 pp");
    expect(formatDelta(-0.01, "percent")).toBe(`${MINUS}1.0 pp`);
  });
  it("computes relative change and guards zero bases", () => {
    expect(formatChange(18.42, 15.96)).toBe("+15.4%");
    expect(formatChange(5, 0)).toBe("–");
  });
  it("writes very small shares as <1%", () => {
    expect(formatShare(0.004)).toBe("<1%");
    expect(formatShare(0.5)).toBe("50%");
  });
});

describe("tickFormatter", () => {
  it("uses one magnitude and the fewest distinct decimals", () => {
    const f = tickFormatter("currency", [0, 5000, 10000, 15000]);
    expect([0, 5000, 10000, 15000].map(f)).toEqual(["$0", "$5K", "$10K", "$15K"]);
    const g = tickFormatter("currency", [1_000_000, 1_500_000, 2_000_000]);
    const labels = [1_000_000, 1_500_000, 2_000_000].map(g);
    expect(new Set(labels).size).toBe(3);
    expect(labels.every((l) => l.endsWith("M"))).toBe(true);
  });
});

describe("labelFormatter", () => {
  const M = "−";
  it("shares one magnitude across labels in a chart", () => {
    const f = labelFormatter("currency", [17800, 12900, 4500, -700]);
    expect([17800, 4500, -700].map(f)).toEqual(["$17.8K", "$4.5K", `${M}$0.7K`]);
  });
  it("drops decimals when labels are large in their magnitude", () => {
    const f = labelFormatter("currency", [640000, 95000], { delta: true });
    expect([640000, -95000].map(f)).toEqual(["+$640K", `${M}$95K`]);
  });
  it("leaves small sets, zero, missing and percent alone", () => {
    expect(labelFormatter("currency", [900, 40])(40)).toBe("$40");
    expect(labelFormatter("currency", [20000, 0])(0)).toBe("$0");
    expect(labelFormatter("currency", [20000])(null)).toBe("–");
    expect(labelFormatter("percent", [0.5])(0.5)).toBe("50%");
  });
});

describe("dates are UTC", () => {
  it("parses date-only ISO strings at UTC midnight", () => {
    expect(parseDate("2026-03-01")).toBe(Date.UTC(2026, 2, 1));
    expect(parseDate("not a date")).toBeNull();
    expect(parseDate(null)).toBeNull();
  });
  it("formats in UTC regardless of local zone", () => {
    expect(formatDate(Date.UTC(2026, 2, 1), "day")).toMatch(/Mar\s+1/);
    expect(formatDate(Date.UTC(2026, 0, 1), "year")).toBe("2026");
  });
  it("uses every month with an explicit month grain even when the automatic count is smaller", () => {
    const first = Date.UTC(2026, 0, 15);
    const last = Date.UTC(2026, 11, 15);
    const { ticks, grain } = timeTicks(first, last, 6, "month");
    expect(grain).toBe("month");
    expect(ticks.map((tick) => new Date(tick).getUTCMonth())).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(ticks[0]).toBe(first);
    expect(ticks.at(-1)).toBe(last);
  });
  it("produces calendar-aligned time ticks", () => {
    const { ticks, grain } = timeTicks(Date.UTC(2026, 0, 1), Date.UTC(2026, 11, 31));
    expect(grain).toMatch(/month|quarter/);
    for (const t of ticks) expect(new Date(t).getUTCDate()).toBe(1);
  });
});

describe("scales", () => {
  it("linear scale maps and inverts", () => {
    const s = linearScale([0, 100], [0, 200]);
    expect(s(50)).toBe(100);
    expect(s.invert(100)).toBe(50);
  });
  it("degenerate domains don't produce NaN", () => {
    const s = linearScale([5, 5], [0, 100]);
    expect(Number.isFinite(s(5))).toBe(true);
    const d = valueDomain([], {});
    expect(d.ticks.every(Number.isFinite)).toBe(true);
    const z = valueDomain([0, 0, 0], { includeZero: true });
    expect(z.domain[1]).toBeGreaterThan(z.domain[0]);
  });
  it("nice ticks are round and cover the data", () => {
    const t = niceTicks(3, 97);
    expect(t[0]).toBeLessThanOrEqual(3);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(97);
    expect(t).toContain(0);
  });
  it("bars always include zero", () => {
    const { domain } = valueDomain([50, 60, 70], { includeZero: true });
    expect(domain[0]).toBe(0);
  });
  it("band scale finds bands from positions", () => {
    const b = bandScale(4, [0, 400]);
    expect(b.indexAt(b(2) + b.bandwidth / 2)).toBe(2);
    expect(b.bandwidth).toBeGreaterThan(0);
  });
  it("sequential and diverging steps stay in range", () => {
    expect(sequentialStep(0, 0, 10)).toBeGreaterThanOrEqual(1);
    expect(sequentialStep(10, 0, 10)).toBeLessThanOrEqual(7);
    expect(sequentialStep(5, 5, 5)).toBeGreaterThanOrEqual(1);
    expect(divergingStep(0, 10)).toBe(0);
    expect(divergingStep(10, 10)).toBe(3);
    expect(divergingStep(-10, 10)).toBe(-3);
    expect(divergingStep(1, 0)).toBe(0);
  });
});

describe("paths", () => {
  it("breaks lines at missing values and keeps isolated points", () => {
    const pts: ([number, number] | null)[] = [[0, 0], [1, 1], null, [3, 3], null, [5, 5], [6, 6]];
    expect(segments(pts)).toHaveLength(3);
    expect(linePath(pts).match(/M/g)).toHaveLength(2);
    expect(isolatedPoints(pts)).toEqual([[3, 3]]);
  });
  it("never emits NaN", () => {
    for (const curve of ["linear", "monotone", "step", "step-before"] as const) {
      expect(linePath([[0, 0], [0, 0], [1, 5]], curve)).not.toMatch(/NaN/);
      expect(areaPath([[0, 0], [1, 5], null, [3, 2]], 10, curve)).not.toMatch(/NaN/);
    }
    expect(barPath(0, 0, 0, 0)).not.toMatch(/NaN/);
    expect(barPath(0, 0, 10, 2, 4)).not.toMatch(/NaN/);
    expect(arcPath(50, 50, 20, 40, 0, Math.PI * 2)).not.toMatch(/NaN/);
  });
});

describe("data checks", () => {
  it("classifies values", () => {
    expect(readNum(3).state).toBe("ok");
    expect(readNum(null).state).toBe("missing");
    expect(readNum(Number.NaN).state).toBe("missing");
    expect(readNum("12").state).toBe("invalid");
  });
  it("reports empty, invalid and duplicate data", () => {
    expect(hasError(checkRows([], { xKey: "x", valueKeys: ["y"] }))).toBe(true);
    expect(hasError(checkRows([{ x: "a", y: "oops" }], { xKey: "x", valueKeys: ["y"] }))).toBe(true);
    const dup = checkRows([{ x: "a", y: 1 }, { x: "a", y: 2 }], { xKey: "x", valueKeys: ["y"] });
    expect(dup.some((i) => i.level === "warning")).toBe(true);
    const gaps = checkRows([{ x: "a", y: null }, { x: "b", y: 2 }], { xKey: "x", valueKeys: ["y"], allowMissing: true });
    expect(hasError(gaps)).toBe(false);
  });
  it("columns keep missing as null", () => {
    expect(column([{ y: 1 }, { y: null }, {}], "y").values).toEqual([1, null, null]);
  });
  it("CSV guards against formula injection and quotes", () => {
    const csv = toCSV([{ key: "a", label: "A" }], [{ a: "=HYPERLINK(1)" }, { a: 'say "hi", ok' }]);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain('"say ""hi"", ok"');
  });
  it("quantile and extent", () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(extent([null, 3, -1, undefined])).toEqual([-1, 3]);
    expect(extent([null])).toBeNull();
  });
});

describe("colour assignment", () => {
  it("explicit colours don't consume palette slots and order is stable", () => {
    const c = seriesColors([{ key: "a", color: "red" }, { key: "b" }, { key: "c" }] as never);
    expect(c.a).toBe("red");
    expect(c.b).toContain("--clui-s1");
    expect(c.c).toContain("--clui-s2");
    // highlight: emphasised series take slots in order, others become context grey
    const h = seriesColors([{ key: "a" }, { key: "b" }] as never, "b");
    expect(h.b).toContain("--clui-s1");
    expect(h.a).toContain("context");
  });
  it("favorable direction drives tone, not sign", () => {
    expect(toneOf(-5, "down")).toBe("good");
    expect(toneOf(5, "down")).toBe("bad");
    expect(toneOf(5, "up")).toBe("good");
    expect(toneOf(0, "up")).toBe("neutral");
  });
});

describe("chart algorithms", () => {
  it("treemap rectangles tile the area exactly", () => {
    const rects = squarify([6, 6, 4, 3, 2, 2, 1], { x: 0, y: 0, w: 600, h: 400 } as never);
    const area = rects.reduce((s, r) => s + r.w * r.h, 0);
    expect(area).toBeCloseTo(240000, 0);
    for (const r of rects) expect(r.w >= 0 && r.h >= 0).toBe(true);
  });
  it("histogram bins every value once", () => {
    const vals = [1, 2, 2, 3, 3, 3, 10];
    const bins = binValues(vals, {});
    expect(bins.reduce((s, b) => s + b.count, 0)).toBe(vals.length);
    expect(binValues([5, 5, 5], {}).reduce((s, b) => s + b.count, 0)).toBe(3);
  });
  it("histogram bin edges are round numbers, not the data minimum", () => {
    const b = binValues([13.7, 21.2, 24.9, 33.3, 47.1, 52.8], { bins: 5 });
    expect(b[0].x0).toBeLessThanOrEqual(13.7);
    for (const e of b.flatMap((x) => [x.x0, x.x1])) expect(e % 10).toBeCloseTo(0, 9);
    const small = binValues([0.13, 0.27, 0.41, 0.58, 0.66], { bins: 5 });
    for (const e of small.map((x) => x.x0)) expect(String(e).length).toBeLessThanOrEqual(4);
  });
  it("linear fit", () => {
    const f = linearFit([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
    expect(f?.slope).toBeCloseTo(2);
    expect(f?.intercept).toBeCloseTo(1);
    expect(linearFit([{ x: 1, y: 1 }])).toBeNull();
    expect(linearFit([{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }]), "vertical: no fit").toBeNull();
  });
  it("box stats", () => {
    const s = boxStats("x", [1, 2, 3, 4, 5, 6, 7, 8, 100]);
    expect(s.med).toBe(5);
    expect(s.outliers).toContain(100);
  });
});

describe("review fixes 1.4.0", () => {
  it("money keeps its own decimals in tooltips and never shows one decimal", async () => {
    const eur = { kind: "currency" as const, currency: "EUR", locale: "en-IE" };
    expect(formatValue(386.6, eur, { context: "tooltip" })).toBe("€386.60");
    expect(formatValue(7.15, eur, { context: "tooltip" })).toBe("€7.15");
    expect(formatValue(278.9, eur, { context: "tooltip" })).toBe("€278.90");
    expect(formatValue(27.5, "currency")).toBe("$27.50");
    expect(formatValue(386.6, "currency")).toBe("$387");
    expect(formatValue(1200, { kind: "currency", currency: "JPY" }, { context: "tooltip" })).toMatch(/1,200/);
  });

  it("months read as months", () => {
    expect(formatDate(Date.UTC(2026, 2, 1), "month")).toBe("Mar ’26");
    expect(formatDate(Date.UTC(2026, 2, 1), "month", "long")).toBe("Mar 2026");
  });

  it("app-wide locale and currency defaults", async () => {
    const { setFormatDefaults } = await import("../charts/core/format");
    setFormatDefaults({ currency: "EUR", locale: "de-DE" });
    try {
      expect(formatValue(1234.5, "currency", { context: "tooltip" })).toMatch(/^1\.234,50\s€$/);
      expect(formatValue(5, { kind: "currency", currency: "USD", locale: "en-US" })).toBe("$5");
    } finally {
      setFormatDefaults({});
    }
    expect(formatValue(5, "currency")).toBe("$5");
  });

  it("crowded category labels wrap, then rotate, before any are skipped", async () => {
    const { planXLabels } = await import("../charts/core/axis");
    expect(planXLabels(["Jan", "Feb"], 60).mode).toBe("plain");
    const wrap = planXLabels(["Salary income", "Rent and utilities", "Groceries"], 70);
    expect(wrap.mode).toBe("wrap");
    expect(wrap.lines?.[1]).toEqual(["Rent and", "utilities"]);
    expect(wrap.extra).toBeGreaterThan(0);
    const rot = planXLabels(Array.from({ length: 12 }, (_, i) => `Category number ${i + 1}`), 30);
    expect(rot.mode).toBe("rotate");
    expect(planXLabels(["2026-01-01", "2026-02-01"], 20, "thin").mode).toBe("thin");
  });
});
