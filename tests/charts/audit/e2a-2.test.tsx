import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { LineChart } from "../../../charts/line-chart";

it.each(["2026-01-01", "2025-12-01"])("E2A-2 draws forecasts starting at or before the first date", (from) => {
  const { container } = render(<LineChart width={500} xType="time" data={[
    { x: "2026-01-01", v: 50 }, { x: "2026-02-01", v: 65 },
  ]} x="x" series={["v"]} forecastFrom={from} />);
  expect(container.querySelector("svg")?.textContent).toContain("Forecast");
  expect(container.querySelector("g.clui-mark path[stroke-dasharray='4 4']")?.getAttribute("d")).toMatch(/L/);
});
