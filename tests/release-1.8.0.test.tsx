// 1.8.0: log scale, a second y axis, server-side images.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LineChart } from "../charts/line-chart";
import { AreaChart } from "../charts/area-chart";
import { logDomain, logScale } from "../charts/core/scale";

describe("logDomain", () => {
  it("uses 1-2-5 ticks over a short range", () => {
    const { domain, ticks } = logDomain([3, 40]);
    expect(domain).toEqual([2, 50]);
    expect(ticks).toEqual([2, 5, 10, 20, 50]);
  });
  it("uses powers of ten over many decades, with exact values", () => {
    const { domain, ticks } = logDomain([0.004, 120, 3_000_000]);
    expect(domain[0]).toBe(0.002);
    expect(domain[1]).toBe(5_000_000);
    // nine decades: every other power of ten, aligned so 1 and 100 stay on the axis
    expect(ticks).toEqual([0.01, 1, 100, 10000, 1000000]);
  });
  it("ignores zero, negatives and non-finite values", () => {
    expect(logDomain([0, -5, Number.NaN, 7, 9]).domain).toEqual([5, 10]);
    expect(logDomain([]).domain).toEqual([1, 10]);
    expect(logDomain([0, -1]).domain).toEqual([1, 10]);
  });
  it("keeps a fixed positive domain", () => {
    expect(logDomain([5, 50], { domain: [1, 1000] }).domain).toEqual([1, 1000]);
  });
  it("logScale spaces decades evenly and maps non-positive values to NaN", () => {
    const y = logScale([1, 1000], [300, 0]);
    expect(y(1)).toBe(300);
    expect(y(10)).toBeCloseTo(200);
    expect(y(100)).toBeCloseTo(100);
    expect(y(1000)).toBeCloseTo(0);
    expect(y(0)).toBeNaN();
    expect(y.invert(100)).toBeCloseTo(100);
  });
});

const growth = [
  { year: "2019", users: 120, revenue: 4 },
  { year: "2020", users: 1_400, revenue: 30 },
  { year: "2021", users: 18_000, revenue: 260 },
  { year: "2022", users: 210_000, revenue: 2_900 },
  { year: "2023", users: 2_600_000, revenue: 31_000 },
];

const tickLabels = (c: HTMLElement) => [...c.querySelectorAll(".clui-axis text.clui-tick")].map((t) => t.textContent);

describe("line chart with yScale=\"log\"", () => {
  it("labels each decade with its own unit and draws every point", () => {
    const { container } = render(<LineChart data={growth} x="year" series={["users", "revenue"]} yScale="log" width={640} />);
    const labels = tickLabels(container);
    expect(labels).toContain("100");
    expect(labels).toContain("10K");
    expect(labels).toContain("1M");
    expect(labels.join(" ")).not.toMatch(/0\.00\dK|NaN/);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(container.textContent).toContain("log scale");
    expect(container.querySelector(".clui-note[data-level=warning]")).toBeNull();
  });
  it("leaves zero and negative values as gaps, with a note", () => {
    const data = growth.map((r, i) => (i === 2 ? { ...r, users: 0 } : i === 3 ? { ...r, users: -5 } : r));
    const { container } = render(<LineChart data={data} x="year" series={["users"]} yScale="log" width={640} />);
    expect(container.textContent).toContain("2 values of zero or below can't sit on a log scale");
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
  it("area charts keep a linear axis and say why", () => {
    const { container } = render(<AreaChart data={growth} x="year" series={["users"]} yScale="log" width={640} />);
    expect(container.textContent).toContain("A log scale needs lines");
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
  it("drops references that can't sit on the axis instead of drawing them at NaN", () => {
    const { container } = render(
      <LineChart data={growth} x="year" series={["users"]} yScale="log" references={[{ value: 0, label: "zero" }, { value: 1000, label: "1K" }]} width={640} />,
    );
    expect(container.innerHTML).not.toMatch(/NaN/);
  });
});

const sales = [
  { m: "Jan", revenue: 120_000, margin: 0.31 },
  { m: "Feb", revenue: 135_000, margin: 0.29 },
  { m: "Mar", revenue: 150_000, margin: 0.34 },
];

describe("second y axis (axis: \"right\")", () => {
  const chart = (extra = {}) =>
    render(
      <LineChart
        data={sales}
        x="m"
        series={[{ key: "revenue", label: "Revenue" }, { key: "margin", label: "Margin", axis: "right" }]}
        format="currency"
        rightFormat="percent"
        width={640}
        {...extra}
      />,
    );
  it("gives the right series its own scale and format", () => {
    const { container } = chart();
    const labels = tickLabels(container).join(" ");
    expect(labels).toMatch(/\$\d+K/); // left: currency
    expect(labels).toMatch(/\d+%/); // right: percent
    expect(container.textContent).toContain("Margin (right axis)");
    expect(container.textContent).toContain("Margin is read on the right axis");
    expect(container.textContent).toContain("Margin from 31% to 34%");
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
  it("spreads both lines over the plot height instead of flattening the small one", () => {
    const { container } = chart();
    const paths = [...container.querySelectorAll("g.clui-mark path")].map((p) => p.getAttribute("d") ?? "");
    const ys = (d: string) => [...d.matchAll(/[ML][\d.]+,([\d.]+)/g)].map((m) => Number(m[1]));
    // on one shared axis the margin line (0.29-0.34 next to 120K-150K) would be flat at zero
    const spread = (d: string) => Math.max(...ys(d)) - Math.min(...ys(d));
    expect(paths.length).toBe(2);
    expect(spread(paths[1])).toBeGreaterThan(10);
    expect(spread(paths[0])).toBeGreaterThan(10);
  });
  it("the table formats each column with its own axis format", () => {
    const { container } = chart({ defaultView: "table" });
    expect(container.querySelector("table")?.textContent ?? "").toMatch(/31%/);
  });
  it("is ignored with a note on stacked charts", () => {
    const { container } = render(<AreaChart data={sales} x="m" series={["revenue", { key: "margin", axis: "right" }]} width={640} />);
    expect(container.textContent).toContain("A second y axis needs lines");
  });
  it("needs a series on each side: all on the right means one axis", () => {
    const { container } = render(<LineChart data={sales} x="m" series={[{ key: "margin", axis: "right" }]} format="percent" width={640} />);
    expect(container.textContent).not.toContain("right axis");
  });
});

import { ComboChart } from "../charts/combo-chart";

describe("combo chart layout=\"overlay\"", () => {
  const rows = [
    { m: "Sep", orders: 1200, aov: 61.5 },
    { m: "Oct", orders: 1350, aov: 60.2 },
    { m: "Nov", orders: 2400, aov: 55.9 },
  ];
  const props = {
    data: rows,
    x: "m",
    top: { key: "aov", label: "AOV", format: { kind: "currency" as const, decimals: 2 }, type: "line" as const },
    bottom: { key: "orders", label: "Orders", format: "integer" as const, type: "bar" as const },
    width: 640,
  };
  it("draws one panel with the bars on the left axis and the line on the right", () => {
    const { container } = render(<ComboChart {...props} layout="overlay" />);
    const labels = tickLabels(container).join(" ");
    expect(labels).toMatch(/2,?\d00|2K/); // orders
    expect(labels).toMatch(/\$\d+/); // AOV
    expect(labels).toContain("Orders");
    expect(labels).toContain("AOV");
    expect(container.textContent).toContain("Orders on the left axis and AOV on the right axis");
    expect(container.querySelectorAll(".clui-annot").length).toBe(0); // no panel titles
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
  it("panels stay the default", () => {
    const { container } = render(<ComboChart {...props} />);
    expect(container.querySelectorAll(".clui-annot").length).toBe(2);
    expect(container.textContent).toContain("Two-panel chart");
  });
});
