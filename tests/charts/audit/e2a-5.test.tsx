import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { GroupedBarChart } from "../../../charts/grouped-bar-chart";

it.each(["vertical", "horizontal"] as const)("E2A-5 labels each %s grouped bar with its own value", (orientation) => {
  const { container } = render(<GroupedBarChart width={550} orientation={orientation}
    data={[{ year: "2026", a: 40, b: -60 }]} x="year" series={["a", "b"]} labels />);
  const labels = [...container.querySelectorAll("svg .clui-label")].map((node) => node.textContent);
  expect(labels).toEqual(["40", "−60"]);
  if (orientation === "vertical") {
    const negative = [...container.querySelectorAll("svg .clui-label")].find((node) => node.textContent === "−60");
    const tick = [...container.querySelectorAll("svg .clui-tick")].find((node) => node.textContent === "2026");
    expect(Number(tick?.getAttribute("y")) - Number(negative?.getAttribute("y"))).toBeGreaterThan(12);
  }
});
