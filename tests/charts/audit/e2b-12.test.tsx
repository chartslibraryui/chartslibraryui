import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { ComboChart } from "../../../charts/combo-chart";

it("E2B-12 draws overlay bars side by side and gives them distinct colors", () => {
  const { container } = render(<ComboChart width={620} layout="overlay" x="period" top={{ key: "a", type: "bar" }}
    bottom={{ key: "b", type: "bar" }} data={[{ period: "Jan", a: 12, b: 12 }]} />);
  const bars = [...container.querySelectorAll<SVGPathElement>("svg path.clui-mark")];
  expect(bars).toHaveLength(2);
  expect(bars[0].getAttribute("d")).not.toEqual(bars[1].getAttribute("d"));
  expect(bars[0].style.fill).not.toEqual(bars[1].style.fill);
});
