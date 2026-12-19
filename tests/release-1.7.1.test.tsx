// 1.7.1: fixes from the independent audit (2026-12-09). Run under several time zones:
// TZ=Europe/Amsterdam npx vitest run tests/release-1.7.1.test.tsx (also Asia/Tokyo, America/New_York, UTC).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { checkRows, parseDate } from "../charts/core/data";
import { formatDate, formatValue } from "../charts/core/format";
import { LineChart } from "../charts/line-chart";
import { StackedBarChart } from "../charts/stacked-bar-chart";
import { LikertChart } from "../charts/likert-chart";
import { PopulationPyramid } from "../charts/population-pyramid";
import { binValues } from "../charts/histogram";
import { WaffleChart } from "../charts/waffle-chart";
import { DonutChart } from "../charts/donut-chart";
import { BarChart } from "../charts/bar-chart";

const sr = (c: HTMLElement) => c.querySelector(".clui-sr[id$='-s']")?.textContent ?? "";

describe("dates are calendar dates in every time zone", () => {
  it("keeps the wall-clock date of Date objects and offset-less datetimes", () => {
    for (let m = 0; m < 12; m++) {
      expect(parseDate(new Date(2026, m, 1))).toBe(Date.UTC(2026, m, 1));
      expect(parseDate(`2026-${String(m + 1).padStart(2, "0")}-01T00:00:00`)).toBe(Date.UTC(2026, m, 1));
    }
    expect(parseDate("1/1/2026")).toBe(Date.UTC(2026, 0, 1));
    expect(parseDate("2026/03/01")).toBe(Date.UTC(2026, 2, 1));
    expect(parseDate("Mar 1, 2026")).toBe(Date.UTC(2026, 2, 1));
  });
  it("reads explicit zones as instants", () => {
    expect(parseDate("2026-01-01T00:00:00Z")).toBe(Date.UTC(2026, 0, 1));
    expect(parseDate("2026-01-01T01:00:00+01:00")).toBe(Date.UTC(2026, 0, 1));
    expect(parseDate("2025-12-31T19:00:00-05:00")).toBe(Date.UTC(2026, 0, 1));
  });
  it("rejects impossible dates in every format", () => {
    for (const s of ["2026-02-30", "2026/02/30", "2026.02.30", "02/30/2026", "2026-02-30T10:00", "2026-13-01", "2026-01-01T25:00"]) expect(parseDate(s), s).toBeNull();
  });
  it("labels Jan–Jun as Jan–Jun with Date objects", () => {
    const data = Array.from({ length: 6 }, (_, i) => ({ month: new Date(2026, i, 1), v: 10 + i }));
    const { container } = render(<LineChart data={data} x="month" series={["v"]} />);
    expect(sr(container)).toContain("Jan 2026");
    expect(sr(container)).toContain("Jun 2026");
    expect(sr(container)).not.toContain("Dec 2025");
  });
});

describe("locale", () => {
  it("formats dates in the chart's locale", () => {
    const t = Date.UTC(2026, 2, 5);
    expect(formatDate(t, "month", "long")).toBe("Mar 2026");
    expect(formatDate(t, "month", "long", "de-DE")).toMatch(/März 2026/);
    expect(formatDate(t, "day", "long", "fr-FR")).toMatch(/5 mars 2026/);
    expect(formatDate(t, "month", "short", "en-GB")).toBe("Mar ’26");
  });
  it("uses the locale's own short magnitudes", () => {
    expect(formatValue(4_200_000, { kind: "currency", currency: "EUR", locale: "de-DE" })).toMatch(/4,2\s?Mio\.\s?€/);
    expect(formatValue(4_200_000_000, { kind: "currency", currency: "JPY", locale: "ja-JP" })).toMatch(/42億/);
    expect(formatValue(4_200_000, { kind: "currency", currency: "USD" })).toBe("$4.2M");
  });
  it("writes whole compact values without .0", () => {
    expect(formatValue(95_000, "currency")).toBe("$95K");
  });
});

describe("data checks", () => {
  it("names infinite values instead of printing null", () => {
    const issues = checkRows([{ x: 1, y: Infinity }], { xKey: "x", valueKeys: ["y"] });
    expect(issues[0].message).toContain("infinite");
    expect(issues[0].message).not.toContain("null");
  });
  it("reports empty rows before duplicates", () => {
    const issues = checkRows([null, { x: 1, y: 2 }, undefined], { xKey: "x", valueKeys: ["y"] });
    expect(issues[0].level).toBe("error");
    expect(issues[0].message).toMatch(/2 rows are empty/);
  });
  it("warns when bars are too many to read", () => {
    const data = Array.from({ length: 400 }, (_, i) => ({ k: `c${i}`, v: i + 1 }));
    const { container } = render(<BarChart data={data} x="k" y="v" />);
    expect(container.textContent).toMatch(/400 bars are too many/);
  });
});

describe("summaries and empty charts", () => {
  it("describes shares on 100% stacked bars and handles ties", () => {
    const { container } = render(<StackedBarChart data={[{ k: "X", a: 1, b: 2 }, { k: "Y", a: 1, b: 1 }]} x="k" series={["a", "b"]} normalize />);
    expect(sr(container)).toMatch(/share is highest for Y \(50%\) and lowest for X \(33%\)/);
  });
  it("makes Likert with nothing drawable an error", () => {
    const { container } = render(<LikertChart data={[{ q: "A", n: -1, y: -2 }]} label="q" responses={["n", "y"]} />);
    expect(container.textContent).toMatch(/Nothing to draw/);
    expect(sr(container)).not.toContain(". .");
  });
  it("draws Highcharts-style negative left values in a pyramid", () => {
    const { container } = render(<PopulationPyramid data={[{ g: "0-9", f: -10, m: 12 }, { g: "10-19", f: -8, m: 9 }]} label="g" left="f" right="m" />);
    expect(container.querySelector(".clui-message")).toBeNull();
    expect(container.textContent).toMatch(/mirrored convention/);
  });
  it("keeps the histogram within 40 bins with an outlier", () => {
    expect(binValues([1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 100], {}).length).toBeLessThanOrEqual(40);
  });
  it("warns on duplicate waffle names without React key errors", () => {
    const { container } = render(<WaffleChart data={[{ n: "A", v: 1 }, { n: "A", v: 2 }]} label="n" value="v" />);
    expect(container.textContent).toMatch(/Duplicate names/);
  });
  it("rounds donut shares so they add up to 100%", () => {
    const { container } = render(<DonutChart data={[{ n: "A", v: 1 }, { n: "B", v: 1 }, { n: "C", v: 1 }]} label="n" value="v" />);
    expect(sr(container)).toMatch(/34%.*33%.*33%/);
  });
  it("lets a translated description replace the generated summary", () => {
    const { container } = render(<LineChart data={[{ m: "2026-01-01", v: 1 }, { m: "2026-02-01", v: 2 }]} x="m" series={["v"]} description="Umsatz steigt." />);
    expect(sr(container)).toBe("Umsatz steigt.");
  });
});

describe("impossible dates on any axis", () => {
  it("rejects 2026/02/30 even on a category axis", () => {
    const issues = checkRows([{ d: "2026/01/30", v: 1 }, { d: "2026/02/30", v: 2 }], { xKey: "d", valueKeys: ["v"] });
    expect(issues.some((i) => i.level === "error" && /not a real date/.test(i.message))).toBe(true);
  });
});
