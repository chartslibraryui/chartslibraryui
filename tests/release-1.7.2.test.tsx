// 1.7.2: names that match no row are reported, and wrapped month labels read evenly.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { unmatchedNames } from "../charts/core/data";
import { planXLabels } from "../charts/core/axis";
import { BarChart } from "../charts/bar-chart";
import { LineChart } from "../charts/line-chart";

const months = ["Oct ’25", "Nov ’25", "Dec ’25"];
const data = months.map((month, i) => ({ month, v: 10 + i }));

describe("names that match no row are reported, not silently ignored", () => {
  it("suggests the label that differs only by the apostrophe", () => {
    const [w] = unmatchedNames("partialFrom", "month", "Dec 25", months);
    expect(w.level).toBe("warning");
    expect(w.message).toContain('"Dec 25"');
    expect(w.message).toContain('Did you mean "Dec ’25"?');
  });
  it("says nothing when every name matches, or when nothing is named", () => {
    expect(unmatchedNames("highlight", "month", ["Nov ’25", "Dec ’25"], months)).toEqual([]);
    expect(unmatchedNames("highlight", "month", undefined, months)).toEqual([]);
  });
  it("bar charts show the warning and still mark a correct name", () => {
    const bad = render(<BarChart data={data} x="month" y="v" partialFrom="Dec 25" />);
    expect(bad.container.textContent).toContain("Did you mean");
    const good = render(<BarChart data={data} x="month" y="v" partialFrom="Dec ’25" />);
    expect(good.container.textContent).not.toContain("Did you mean");
    expect(good.container.textContent).toContain("Partial period");
  });
  it("line charts on a category axis show the warning too", () => {
    const { container } = render(<LineChart data={data} x="month" series={["v"]} forecastFrom="Nov 25" />);
    expect(container.textContent).toContain("Did you mean");
  });
});

describe("wrapped labels read evenly", () => {
  it("breaks every month label once some need two lines", () => {
    // "September ’25" needs two lines at this width and "May ’25" doesn't: both break, so the axis is even.
    const plan = planXLabels(["September ’25", "May ’25"], 74);
    expect(plan.mode).toBe("wrap");
    expect(plan.lines).toEqual([
      ["September", "’25"],
      ["May", "’25"],
    ]);
  });
});

// 1.7.3: what a screen reader hears.
import { fireEvent } from "@testing-library/react";
import { WaffleChart } from "../charts/waffle-chart";

describe("screen readers hear the summary on focus and each value on arrow keys", () => {
  it("the focusable plot is described by the chart summary", () => {
    const { container } = render(<BarChart data={data} x="month" y="v" title="Sales" />);
    const plot = container.querySelector('svg[tabindex="0"]')!;
    const id = plot.getAttribute("aria-describedby")!;
    expect(id).toBeTruthy();
    expect(container.querySelector(`[id="${id}"]`)?.textContent).toContain("Dec ’25");
  });
  it("arrow keys write one sentence into a live region that existed before", () => {
    const { container } = render(<LineChart data={data} x="month" series={["v"]} />);
    const live = document.getElementById("clui-live")!;
    expect(live.getAttribute("aria-live")).toBe("polite");
    const plot = container.querySelector('svg[tabindex="0"]') as SVGElement;
    plot.focus();
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(live.textContent).toMatch(/^Oct ’25: /);
  });
  it("charts without a tooltip announce too (waffle)", () => {
    const { container } = render(<WaffleChart data={[{ name: "A", value: 60 }, { name: "B", value: 40 }]} label="name" value="value" />);
    const plot = container.querySelector('svg[tabindex="0"]') as SVGElement;
    plot.focus();
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(document.getElementById("clui-live")!.textContent).toBe("A: 60%");
  });
});
