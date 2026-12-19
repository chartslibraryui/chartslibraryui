import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BarChart } from "../../charts/bar-chart";
import { DonutChart } from "../../charts/donut-chart";
import { GroupedBarChart } from "../../charts/grouped-bar-chart";
import { LineChart } from "../../charts/line-chart";
import { StackedBarChart } from "../../charts/stacked-bar-chart";

const dataset = [
  { date: "Jan", val: 60, low: -30, high: 180, note: "<img src=broken>" },
  { date: "Feb", val: 70, low: 99, high: 50, note: "Reversed" },
  { date: "Mar", val: 80, low: null, high: 120, note: "Missing" },
  { date: "Apr", val: 90, low: 80, high: 100, note: "Last row" },
];
const pointRanges = { val: { low: "low", high: "high" } };

function firstPoint(container: HTMLElement, key = "Home") {
  const plot = container.querySelector<SVGElement>("svg[tabindex='0']");
  if (!plot) throw new Error("Missing focusable chart");
  plot.focus();
  fireEvent.keyDown(plot, { key });
}

it("extends and replaces tooltip content while keeping the keyboard readout", () => {
  const { container } = render(<BarChart width={400} x="date" y="val" data={dataset}
    renderTooltip={({ data, row }) => data.title === "Jan" ? { append: row?.note } : "Custom " + row?.note} />);
  firstPoint(container);
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("Jan");
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain(dataset[0].note);
  expect(container.querySelector(".clui-tooltip img")).toBeNull();
  expect(document.querySelector("#clui-live")?.textContent).toContain("Jan: val 60");
  firstPoint(container, "End");
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("Custom Last row");
  expect(document.querySelector("#clui-live")?.textContent).toContain("Apr: val 90");
});

it("passes the original slice row and leaves the aggregate row undefined", () => {
  const renderTooltip = vi.fn(() => undefined);
  const { container } = render(<DonutChart width={500} label="date" value="val" data={dataset} maxSlices={3} renderTooltip={renderTooltip} />);
  firstPoint(container);
  expect(renderTooltip.mock.lastCall).toEqual([expect.objectContaining({ row: dataset[2] })]);
  firstPoint(container, "End");
  expect(renderTooltip.mock.lastCall).toEqual([expect.objectContaining({ row: undefined })]);
});

it.each(["vertical", "horizontal"] as const)("shows valid range whiskers in %s bars and reports all bounds", (orientation) => {
  const { container } = render(<GroupedBarChart width={480} orientation={orientation}
    x="date" series={["val"]} data={dataset} pointRanges={pointRanges} labels={false} />);
  expect(container.querySelectorAll(".clui-range-whisker")).toHaveLength(2);
  expect(container.querySelector(".clui-note")?.textContent).toContain("2 ranges");
  firstPoint(container);
  const tip = within(container.querySelector(".clui-tooltip") as HTMLElement);
  expect(tip.getByText("val Low")).toBeTruthy();
  expect(tip.getByText("180")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  const table = within(screen.getByRole("table"));
  expect(table.getByRole("columnheader", { name: "val High" })).toBeTruthy();
  expect(table.getByRole("row", { name: /Feb 70 99 50/ })).toBeTruthy();
});

it("adds range marks on the correct line axes and gaps at invalid bounds", () => {
  const data = dataset.map((r) => ({ ...r, other: 4, floor: 2, ceil: 6 }));
  const { container } = render(<LineChart width={540} x="date" series={["val", { key: "other", axis: "right" }]} data={data}
    yDomain={[0, 100]} rightDomain={[0, 5]}
    pointRanges={{ ...pointRanges, other: { low: "floor", high: "ceil" } }} />);
  const bands = [...container.querySelectorAll(".clui-range-band")];
  expect(bands).toHaveLength(2);
  expect(bands[0].querySelectorAll("line")).toHaveLength(2);
  expect(bands[1].querySelector("path")?.getAttribute("d")).toMatch(/Z$/);
  expect(container.textContent).not.toContain("outside the fixed y axis");
  firstPoint(container);
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("other High6");
});

it.each(["vertical", "horizontal"] as const)("marks signed net values for %s stacks and keeps full net in table", (orientation) => {
  const { container } = render(<StackedBarChart width={480} orientation={orientation}
    data={[{ month: "Feb", added: 120, lost: -160 }, { month: "Mar", added: 80, lost: -10 }]}
    x="month" series={["added", "lost"]} showNet />);
  expect(container.querySelectorAll(".clui-net-mark")).toHaveLength(2);
  firstPoint(container);
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("Net−40");
  fireEvent.click(screen.getByRole("button", { name: "lost" }));
  firstPoint(container);
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("Net120");
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByRole("columnheader", { name: "Net" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "−40" })).toBeTruthy();
});

it("labels long chronological columns by period and keeps original dates on keyboard", () => {
  const data = Array.from({ length: 184 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
    val: 10,
  }));
  const { container } = render(<BarChart width={380} data={data} x="date" y="val" />);
  const labels = [...container.querySelectorAll(".clui-axis .clui-tick")].map((node) => node.textContent);
  expect(labels).toContain("Jan ’26");
  expect(labels).toContain("Jul ’26");
  expect(labels).not.toContain("2026-01-01");
  expect(container.querySelectorAll(".clui-mark")).toHaveLength(data.length);
  firstPoint(container);
  expect(container.querySelector(".clui-tooltip")?.textContent).toContain("2026-01-01");
});

const axisLabels = (dates: string[], width: number) => {
  const { container } = render(<BarChart width={width} data={dates.map((date, i) => ({ date, val: i + 1 }))} x="date" y="val" />);
  return [...container.querySelectorAll(".clui-axis .clui-tick")].map((node) => node.textContent ?? "");
};

it.each([320, 700])("shows days when a date axis covers only a few weeks (%i px)", (width) => {
  const dates = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 0, 20 + i)).toISOString().slice(0, 10));
  const days = axisLabels(dates, width).filter((text) => /^(Jan|Feb) \d+$/.test(text));
  expect(days[0]).toBe("Jan 20");
  expect(days.length).toBeGreaterThanOrEqual(3);
  expect(new Set(days).size).toBe(days.length);
});

it("keeps the given labels when one day has several bars", () => {
  const dates = Array.from({ length: 24 }, (_, i) => `2026-01-05 ${String(i).padStart(2, "0")}:00`);
  expect(axisLabels(dates, 900).some((text) => text.includes(":00"))).toBe(true);
});
