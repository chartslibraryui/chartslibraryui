import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { parseDate } from "../charts/core/data";
import { LineChart } from "../charts/line-chart";
import { AreaChart } from "../charts/area-chart";
import { DonutChart } from "../charts/donut-chart";
import { DataTable, TABLE_VIEW_LIMIT } from "../charts/core/frame";
import { StackedBarChart } from "../charts/stacked-bar-chart";

// Fixes from the 2026-12-09 external audit.
describe("1.6.1 data honesty", () => {
  it("impossible calendar dates are rejected, not rolled into the next month or year", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-13-01")).toBeNull();
    expect(parseDate("2026-02-30T10:00:00Z")).toBeNull();
    expect(parseDate("2026-04-31 08:00")).toBeNull();
    expect(parseDate("2024-02-29")).toBe(Date.UTC(2024, 1, 29));
    expect(parseDate("2026-03-02T00:00:00Z")).toBe(Date.UTC(2026, 2, 2));
  });

  it("a line with an impossible date shows an error instead of moving the point", () => {
    const { container } = render(
      <LineChart data={[{ d: "2026-01-31", v: 1 }, { d: "2026-02-30", v: 2 }, { d: "2026-03-31", v: 3 }]} x="d" xType="time" series={[{ key: "v" }]} />,
    );
    expect(container.textContent).toMatch(/unreadable date/);
  });

  it("a wide time axis with month grain shows all 12 months and a narrow one keeps its endpoints", () => {
    const data = Array.from({ length: 12 }, (_, i) => ({ date: new Date(Date.UTC(2026, i, 1)).toISOString(), value: i }));
    const props = { data, x: "date", xType: "time", grain: "month", series: ["value"] } satisfies React.ComponentProps<typeof LineChart>;
    const { container, rerender } = render(<LineChart {...props} width={1100} />);
    const labels = () => [...container.querySelectorAll(".clui-axis text")].map((node) => node.textContent)
      .filter((label) => label?.includes("’26"));
    expect(labels()).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      .map((month) => month + " ’26"));
    rerender(<LineChart {...props} width={320} />);
    expect(labels().length).toBeLessThan(12);
    expect(labels().at(0)).toBe("Jan ’26");
    expect(labels().at(-1)).toBe("Dec ’26");
  });

  it("an area's fixed domain is widened to include zero", () => {
    const data = [{ m: "Jan", v: 100 }, { m: "Feb", v: 120 }, { m: "Mar", v: 110 }];
    const { container } = render(<AreaChart data={data} x="m" series={[{ key: "v" }]} yDomain={[90, 130]} />);
    const ticks = [...container.querySelectorAll("text")].map((t) => t.textContent);
    // jsdom has no layout width, so only check when the plot rendered
    expect(ticks).toContain("0");
  });

  it("the table view draws at most 1,000 rows and says how many there are", () => {
    const rows = Array.from({ length: 100_000 }, (_, i) => ({ k: `r${i}`, v: i }));
    const { container } = render(<DataTable table={{ columns: [{ key: "k", label: "Key" }, { key: "v", label: "Value" }], rows }} />);
    expect(container.querySelectorAll("tbody tr").length).toBe(TABLE_VIEW_LIMIT);
    expect(container.querySelector("tfoot")?.textContent).toMatch(/1,000 of 100,000 rows/);
  });

  it("patterns give each series after the first a texture, in the bars and the legend", () => {
    const data = [{ m: "Jan", a: 3, b: 2, c: 1 }, { m: "Feb", a: 4, b: 2, c: 2 }];
    const { container } = render(<StackedBarChart data={data} x="m" series={["a", "b", "c"]} patterns />);
    expect(container.querySelectorAll("pattern").length).toBe(3);
    const fills = [...container.querySelectorAll("path.clui-mark")].map((p) => (p as SVGPathElement).style.fill);
    expect(fills.some((f) => f.startsWith("url("))).toBe(true);
    expect(fills.some((f) => !f.startsWith("url("))).toBe(true); // the first series stays solid
    const swatches = [...container.querySelectorAll(".clui-key")].map((k) => (k as HTMLElement).style.background);
    expect(swatches[1]).toMatch(/gradient/);
  });

  it("a rejected donut's screen-reader summary states the error, not a partial whole", () => {
    const { container } = render(
      <DonutChart data={[{ k: "Sales", v: 80 }, { k: "Refund", v: -10 }, { k: "Fees", v: 20 }]} label="k" value="v" />,
    );
    const sr = container.querySelector(".clui-sr")?.textContent ?? "";
    expect(sr).toMatch(/Negative values/);
    expect(sr).not.toMatch(/parts totalling/);
  });
});
