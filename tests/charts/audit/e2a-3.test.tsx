import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { LineChart } from "../../../charts/line-chart";

it("E2A-3 clips marks and reports values outside a fixed axis", () => {
  const { container } = render(<LineChart width={500} data={[
    { x: "A", v: 50, r: 10 }, { x: "B", v: 110, r: 90 },
  ]} x="x" series={["v", { key: "r", axis: "right" }]} yDomain={[90, 130]} rightDomain={[0, 30]} zero={false} />);
  expect(container.querySelector(".clui-note")?.textContent).toMatch(/2 values.*outside.*fixed/i);
  const mark = container.querySelector("g.clui-mark");
  const clip = mark?.closest("[clip-path]")?.getAttribute("clip-path");
  expect(clip).toMatch(/^url\(#.+\)$/);
  expect([...container.querySelectorAll("clipPath")].some((node) => clip === `url(#${node.id})`)).toBe(true);
});
