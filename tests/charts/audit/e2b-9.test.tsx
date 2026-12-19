import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { binValues, Histogram } from "../../../charts/histogram";

it("E2B-9 refuses a bin width that exceeds the allocation limit", () => {
  expect(binValues([0, 2000], { binWidth: 1 })).toEqual([]);
  render(<Histogram width={520} data={[0, 2000]} binWidth={1} />);
  expect(screen.getByRole("alert").textContent).toMatch(/too many bins/i);
});

it.each([0, -1, Infinity, NaN])("E2B-9 rejects invalid bin widths (%s)", (binWidth) => {
  render(<Histogram width={520} data={[0, 4, 10]} binWidth={binWidth} />);
  expect(screen.getByRole("alert").textContent).toMatch(/binWidth.*positive.*finite/);
});
