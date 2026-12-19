import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BarChart } from "../../../charts/bar-chart";
import { HorizontalBarChart } from "../../../charts/horizontal-bar-chart";
import { ChartFrame } from "../../../charts/core/frame";

const rows = [{ x: "A", y: 1 }, { x: "B", y: 2 }, { x: "C", y: 3 }];

it.each([BarChart, HorizontalBarChart])("E2A-1 keeps bar plots mounted when active data shrinks", (Chart) => {
  const view = render(<Chart data={rows} x="x" y="y" width={500} />);
  fireEvent.keyDown(screen.getByRole("group", { name: /use arrow keys/i }), { key: "End" });
  view.rerender(<Chart data={rows.slice(0, 1)} x="x" y="y" width={500} />);
  expect(view.container.querySelector("svg[aria-roledescription='chart']")).not.toBeNull();
  expect(view.container.querySelector(".clui-message")).toBeNull();
});

it("E2A-1 retries a failed plot when it receives a new render", () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  function Plot({ bad }: { bad: boolean }) {
    if (bad) throw new Error("Broken data");
    return <span>New data drawn</span>;
  }
  try {
    const view = render(<ChartFrame summary="Chart" width={500}>{() => <Plot bad />}</ChartFrame>);
    expect(view.container.querySelector(".clui-message")?.textContent).toContain("Broken data");
    view.rerender(<ChartFrame summary="Chart" width={500}>{() => <Plot bad={false} />}</ChartFrame>);
    expect(screen.getByText("New data drawn")).toBeTruthy();
  } finally {
    report.mockRestore();
  }
});
