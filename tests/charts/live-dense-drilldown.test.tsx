import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AreaChart } from "../../charts/area-chart";
import { BarChart } from "../../charts/bar-chart";
import { DonutChart } from "../../charts/donut-chart";
import { LineChart } from "../../charts/line-chart";
import { PieChart } from "../../charts/pie-chart";
import { SunburstChart } from "../../charts/sunburst-chart";
import { Treemap } from "../../charts/treemap";

const data = ["A", "B", "C", "D", "E"].map((x, i) => ({ x, value: i + 10, plan: 2 }));
const branches = [
  { name: "Main", value: 100 }, { name: "Direct", value: 85 }, { name: "Partners", value: 70 },
  { name: "Events", value: 18 }, { name: "Social", value: 12 }, { name: "Local", value: 9 },
];
const children = [{ name: "Alpha", value: 62 }, { name: "Beta", value: 38 }];
const open = (row: (typeof branches)[number]) => row.name === "Main" ? children : undefined;
const figurePlot = (container: HTMLElement) => container.querySelector<SVGElement>("svg[aria-roledescription='chart']")!;
const tip = (container: HTMLElement) => container.querySelector(".clui-tooltip")?.textContent ?? "";

it.each(["line", "area", "bar"] as const)("keeps the active %s point as earlier data moves out", (kind) => {
  const view = (rows: typeof data) => kind === "bar"
    ? <BarChart data={rows} x="x" y="value" width={520} liveWindow={4} />
    : kind === "area" ? <AreaChart data={rows} x="x" series={["value"]} width={520} liveWindow={4} />
      : <LineChart data={rows} x="x" series={["value", "plan"]} width={520} liveWindow={4} />;
  const { container, rerender } = render(view(data.slice(0, 4)));
  if (kind === "line") fireEvent.click(screen.getByRole("button", { name: "plan" }));
  const plot = figurePlot(container);
  plot.focus();
  fireEvent.keyDown(plot, { key: "Home" });
  fireEvent.keyDown(plot, { key: "ArrowRight" });
  expect(tip(container)).toContain("B");
  expect(document.querySelector("#clui-live")?.textContent).toContain("B: value 11");
  rerender(view(data.slice(1).map((row) => ({ ...row, value: row.value + 100 }))));
  expect(figurePlot(container)).toBe(plot);
  expect(document.activeElement).toBe(plot);
  expect(tip(container)).toContain("B");
  expect(tip(container)).toContain("111");
  expect(tip(container)).not.toContain("plan");
  expect(document.querySelector("#clui-live")?.textContent).toContain("B: value 11");
});

it("holds the brushed window as rows roll with liveWindow", () => {
  const liveWindow = 4;
  const view = (rows: typeof data) => <LineChart data={rows} x="x" series={["value"]} width={560} liveWindow={liveWindow} brush />;
  const { container, rerender } = render(view(data.slice(0, 4)));
  const start = screen.getByRole("slider", { name: "Range start" });
  const end = screen.getByRole("slider", { name: "Range end" });
  fireEvent.keyDown(end, { key: "ArrowLeft" });
  expect(start.getAttribute("aria-valuetext")).toBe("A");
  expect(end.getAttribute("aria-valuetext")).toBe("C");
  expect(container.querySelector(".clui-note")?.textContent).toContain("paused");
  rerender(view([...data.slice(2), { x: "F", value: 22, plan: 3 }]));
  expect(start.getAttribute("aria-valuetext")).toBe("A");
  expect(end.getAttribute("aria-valuetext")).toBe("C");
  fireEvent.click(screen.getByRole("button", { name: "Latest data" }));
  expect(start.getAttribute("aria-valuetext")).toBe("C");
  expect(end.getAttribute("aria-valuetext")).toBe("F");
  const plot = figurePlot(container);
  fireEvent.keyDown(plot, { key: "End" });
  expect(tip(container)).toContain("F");
});

it("shows new data in a zoomed chart that has no liveWindow", () => {
  const view = (rows: typeof data) => <LineChart data={rows} x="x" series={["value"]} width={560} brush />;
  const { container, rerender } = render(view(data.slice(0, 4)));
  fireEvent.keyDown(screen.getByRole("slider", { name: "Range end" }), { key: "ArrowLeft" });
  rerender(view([...data.slice(2), { x: "F", value: 22, plan: 3 }].map((row) => ({ ...row, value: row.value * 1000 }))));
  fireEvent.keyDown(figurePlot(container), { key: "Home" });
  expect(tip(container)).toContain("C");
  expect(tip(container)).toContain("12");
  rerender(view(["P", "Q", "R", "S"].map((x) => ({ x, value: 7, plan: 1 }))));
  fireEvent.keyDown(figurePlot(container), { key: "Home" });
  expect(tip(container)).toContain("P");
});

it("keeps donut colours the same with drilldown, and colours every level", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ name: `Row ${i}`, value: 10 + i * 10 }));
  const fills = (c: HTMLElement) => [...figurePlot(c).querySelectorAll<SVGPathElement>("path.clui-mark")].map((p) => p.style.fill);
  const plain = render(<DonutChart data={rows} label="name" value="value" width={500} maxSlices={5} />);
  const { container } = render(<DonutChart data={rows} label="name" value="value" width={500} maxSlices={5}
    drilldown={(row) => row.name === "Row 9" ? children : undefined} />);
  const root = fills(container);
  expect(root).toEqual(fills(plain.container));
  fireEvent.click(figurePlot(container).querySelector("[data-clui-drillable]")!);
  expect(fills(container)).toEqual(["var(--clui-s1)", "var(--clui-s2)"]);
  fireEvent.keyDown(figurePlot(container), { key: "Escape" });
  expect(fills(container)).toEqual(root);
});

it("colours new treemap groups below eight top-level groups", () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ name: `Row ${i}`, value: 10 + i, group: `g${i}` }));
  const { container } = render(<Treemap data={rows} label="name" value="value" group="group" width={500}
    drilldown={(row) => row.name === "Row 0" ? [{ name: "a", value: 3, group: "x" }, { name: "b", value: 2, group: "y" }] : undefined} />);
  fireEvent.click(figurePlot(container).querySelector("[data-clui-drillable]")!);
  expect([...figurePlot(container).querySelectorAll<SVGPathElement>("path.clui-mark")].map((p) => p.style.fill)).toEqual(["var(--clui-s1)", "var(--clui-s2)"]);
});

it.each([DonutChart, PieChart])("opens a folded slice as individual members", (Chart) => {
  const onLeaf = vi.fn();
  const { container } = render(<Chart data={branches} label="name" value="value" width={500} maxSlices={4} drilldown={open} onSelect={onLeaf} />);
  const plot = figurePlot(container);
  expect(plot.querySelectorAll("[data-clui-drillable]")).toHaveLength(2);
  fireEvent.keyDown(plot, { key: "End" });
  fireEvent.keyDown(plot, { key: "Enter" });
  const crumbs = screen.getByRole("navigation", { name: "Drilldown" });
  expect(within(crumbs).getByText("Other")).toBeTruthy();
  expect(container.querySelector(".clui-legend")?.textContent).toContain("Events");
  expect(container.querySelector(".clui-legend")?.textContent).toContain("Local");
  expect(document.querySelector("#clui-live")?.textContent).toBe("Other");
  expect(onLeaf).toHaveBeenCalledOnce();
  fireEvent.keyDown(plot, { key: "Escape" });
  expect(screen.queryByRole("navigation", { name: "Drilldown" })).toBeNull();
});

it("only opens a treemap tile with children and restores the root colours", () => {
  const rows = branches.map((r, i) => ({ ...r, group: i % 2 ? "two" : "one" }));
  const { container } = render(<Treemap data={rows} label="name" value="value" group="group" width={520}
    drilldown={(row) => row.name === "Main" ? children.map((c) => ({ ...c, group: "two" })) : null} />);
  const plot = figurePlot(container);
  const supported = plot.querySelector("[data-clui-drillable]")!;
  const colors = [...plot.querySelectorAll("path")].map((p) => p.style.fill);
  fireEvent.click(supported);
  expect(screen.getByRole("navigation", { name: "Drilldown" }).textContent).toContain("Main");
  expect(figurePlot(container).querySelectorAll("[data-clui-drillable]")).toHaveLength(0);
  expect(figurePlot(container).querySelector("path")?.style.fill).toBe(colors[1]);
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect([...plot.querySelectorAll("path")].map((p) => p.style.fill)).toEqual(colors);
  expect(document.activeElement).toBe(plot);
});

it("zooms a sunburst branch, preserves its colour, and leaves leaf segments passive", () => {
  const { container } = render(<SunburstChart drilldown width={500} levels={["group", "product"]} value="amount" data={[
    { group: "A", product: "AB", amount: 25 }, { group: "A", product: "AC", amount: 40 },
    { group: "B", product: "BD", amount: 30 },
  ]} />);
  const plot = figurePlot(container);
  const arc = plot.querySelector<SVGPathElement>("path[data-clui-drillable]")!;
  const color = arc.style.fill;
  fireEvent.click(arc);
  expect(screen.getByRole("navigation", { name: "Drilldown" }).textContent).toContain("A");
  expect(plot.querySelectorAll("path")).toHaveLength(2);
  expect(plot.querySelectorAll("path[data-clui-drillable]")).toHaveLength(0);
  expect([...plot.querySelectorAll("path")].every((p) => p.style.fill === color)).toBe(true);
  fireEvent.keyDown(plot, { key: "Escape" });
  expect(plot.querySelectorAll("path")).toHaveLength(5);
});
