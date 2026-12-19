import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { AreaChart } from "../../charts/area-chart";
import { BarChart } from "../../charts/bar-chart";
import { ComboChart, type ComboSeries } from "../../charts/combo-chart";
import { HorizontalBarChart } from "../../charts/horizontal-bar-chart";
import { LineChart } from "../../charts/line-chart";
import { ScatterChart } from "../../charts/scatter-chart";

const plot = (node: HTMLElement) => node.querySelector<SVGSVGElement>('svg[aria-roledescription="chart"]')!;
const tooltip = (node: HTMLElement) => node.querySelector(".clui-tooltip")?.textContent;
const orders = [
  { day: "Mon", web: 16, store: 9, goal: 31, average: 13 },
  { day: "Tue", web: -3, store: -5, goal: 28, average: 12 },
  { day: "Wed", web: 13, store: 8, goal: 28, average: 11 },
];

it("keeps the original combo layouts and groups multiple bars alongside multiple lines", () => {
  const { container, rerender } = render(<ComboChart width={490} data={orders} x="day" top={{ key: "goal" }} bottom={{ key: "web" }} />);
  expect(plot(container).getAttribute("aria-label")).toContain("Two-panel chart");
  rerender(<ComboChart width={490} data={orders} x="day" layout="overlay" top={{ key: "goal" }} bottom={{ key: "web" }} />);
  expect(plot(container).getAttribute("aria-label")).toContain("two y axes");
  const series: ComboSeries[] = [
    { key: "web", type: "bar" }, { key: "store", type: "bar" },
    { key: "goal", type: "line" }, { key: "average", type: "line", axis: "right" },
  ];
  const view = (barLayout: "grouped" | "stacked") => <ComboChart width={490} data={orders} x="day" series={series} barLayout={barLayout} rightLabel="Average price" />;
  rerender(view("grouped"));
  expect(container.querySelectorAll("[data-clui-combo-series]")).toHaveLength(4);
  expect(screen.getByText("Average price")).toBeTruthy();
  const barX = (key: string) => container.querySelector(`[data-clui-combo-series="${key}"] path`)?.getAttribute("d")?.match(/^M([\d.]+)/)?.[1];
  expect(Number(barX("web"))).toBeLessThan(Number(barX("store")));
  rerender(view("stacked"));
  expect(barX("web")).toBe(barX("store"));
  expect(barX("web")).toBeDefined();
  fireEvent.keyDown(plot(container), { key: "Home" });
  expect(tooltip(container)).toContain("Mon");
  expect(tooltip(container)).toContain("store9");
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("row", { name: /Tue.*−3.*−5.*28.*12/ })).toBeTruthy();
});

it("reserves the first eight palette colors across ten mixed measures and after hiding a series", () => {
  const series: ComboSeries[] = Array.from({ length: 10 }, (_, i) => ({ key: `series-${i}`, type: i % 2 ? "line" : "bar" }));
  const rows = ["A", "B"].map((x) => ({ x, ...Object.fromEntries(series.map((s, i) => [s.key, i + 1])) }));
  const { container } = render(<ComboChart width={420} data={rows} x="x" series={series} />);
  const path = (i: number) => container.querySelector<SVGPathElement>(`[data-clui-combo-series="series-${i}"] path`);
  for (let i = 0; i < 10; i++) expect(path(i)?.style[i % 2 ? "stroke" : "fill"]).toBe(i < 8 ? `var(--clui-s${i + 1})` : "var(--clui-context)");
  fireEvent.click(screen.getByRole("button", { name: "series-0" }));
  expect(path(1)?.style.stroke).toBe("var(--clui-s2)");
});

const readings = Array.from({ length: 15 }, (_, i) => ({ day: `D${i}`, value: i + 1 }));

it("links keyboard plot zoom to the brush, holds live data and resets to the latest rows", () => {
  const view = (data: typeof readings) => <AreaChart width={490} x="day" data={data} series={["value"]} liveWindow={8} brush plotZoom />;
  const { container, rerender } = render(view(readings.slice(0, 10)));
  const end = screen.getByRole("slider", { name: "Range end" });
  expect(end.getAttribute("aria-valuetext")).toBe("D9");
  fireEvent.keyDown(plot(container), { key: "+" });
  const held = end.getAttribute("aria-valuetext");
  expect(held).not.toBe("D9");
  rerender(view(readings));
  expect(end.getAttribute("aria-valuetext")).toBe(held);
  fireEvent.click(screen.getByRole("button", { name: "Latest data" }));
  expect(end.getAttribute("aria-valuetext")).toBe("D14");
});

it("leaves keyboard zoom off by default and redraws an existing brushed view when its data changes", () => {
  const view = (data: typeof readings) => <LineChart width={490} x="day" data={data} series={["value"]} brush />;
  const { container, rerender } = render(view(readings));
  const end = screen.getByRole("slider", { name: "Range end" });
  fireEvent.keyDown(plot(container), { key: "+" });
  expect(end.getAttribute("aria-valuetext")).toBe("D14");
  fireEvent.keyDown(end, { key: "ArrowLeft" });
  const endpoint = end.getAttribute("aria-valuetext");
  rerender(view(readings.map((row) => ({ ...row, value: row.value * 100 }))));
  expect(end.getAttribute("aria-valuetext")).toBe(endpoint);
  fireEvent.keyDown(plot(container), { key: "Home" });
  expect(tooltip(container)).toContain("100");
});

it.each([BarChart, HorizontalBarChart])("includes zero with fixed bar bounds and preserves clipped values", (Chart) => {
  const { container } = render(<Chart width={480} x="day" y="value" yDomain={[10, 25]} labels={false}
    data={[{ day: "A", value: 31 }, { day: "B", value: 18 }, { day: "C", value: -7 }]} />);
  expect(container.textContent).toContain("extended to include zero");
  expect(container.textContent).toContain("2 bar values outside the fixed value axis are clipped");
  expect([...container.querySelectorAll(".clui-tick")].some((el) => el.textContent === "0")).toBe(true);
  expect(container.querySelectorAll("path.clui-mark")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("cell", { name: "31" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "−7" })).toBeTruthy();
});

it("positions scatter coordinates logarithmically and reports dropped and clipped points separately", () => {
  const data = [
    { x: 10, y: 1 }, { x: 100, y: 10 }, { x: 1000, y: 100 },
    { x: 2000, y: 200 }, { x: -1, y: 30 }, { x: 50, y: 0 },
  ];
  const { container } = render(<ScatterChart width={460} data={data} x="x" y="y"
    xScale="log" yScale="log" xDomain={[10, 1000]} yDomain={[1, 100]} />);
  const points = [...plot(container).querySelectorAll("circle")];
  expect(points).toHaveLength(3);
  const x = points.map((c) => Number(c.getAttribute("cx")));
  expect(x[2] - x[1]).toBeCloseTo(x[1] - x[0]);
  expect(container.textContent).toContain("2 points with a nonpositive log coordinate");
  expect(container.textContent).toContain("1 point outside the fixed axes is clipped");
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(7);
});

it.each([LineChart, AreaChart])("adds readable opt-in labels and notes omitted ones on a narrow plot", (Chart) => {
  const { container, rerender } = render(<Chart width={270} data={readings} x="day" series={["value"]} />);
  expect(container.querySelector("[data-clui-point-labels]")).toBeNull();
  const crowded = Array.from({ length: 65 }, (_, i) => ({ day: String(i), value: 142 }));
  rerender(<Chart width={270} data={crowded} x="day" series={["value"]} pointLabels />);
  const labels = container.querySelectorAll("[data-clui-point-labels] text");
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.length).toBeLessThan(crowded.length);
  expect(container.textContent).toContain("hidden to avoid overlap");
});

it.each([BarChart, HorizontalBarChart])("draws the interval between endpoints and keeps both values visible to keyboard and table readers", (Chart) => {
  const { container } = render(<Chart width={480} data={[
    { job: "West", low: 10, high: 18 }, { job: "East", low: -4, high: 2 },
    { job: "Same", low: 4, high: 4 }, { job: "Gap", low: 20, high: 15 },
  ]} sort="none" x="job" label="Days" floating={{ low: "low", high: "high" }} />);
  expect(container.querySelectorAll("rect[data-clui-floating-bar]")).toHaveLength(3);
  expect(container.textContent).toContain("1 range is missing, non-numeric or reversed");
  fireEvent.keyDown(plot(container), { key: "Home" });
  expect(tooltip(container)).toContain("Days Low10");
  expect(tooltip(container)).toContain("Days High18");
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("columnheader", { name: "Days Low" })).toBeTruthy();
  expect(screen.getByRole("columnheader", { name: "Days High" })).toBeTruthy();
  expect(screen.getByRole("row", { name: /West 10 18/ })).toBeTruthy();
});
