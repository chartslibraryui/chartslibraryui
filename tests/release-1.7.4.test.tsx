// 1.7.4: fixes from the 2026-12-10 audits (ChatGPT, Gemini).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IndexChart } from "../charts/index-chart";
import { parseDate } from "../charts/core/data";

const rows = (a: number | null) => [
  { m: "Jan", a, b: 10 },
  { m: "Feb", a: 5, b: 12 },
  { m: "Mar", a: 8, b: 15 },
];

describe("index chart only indexes series with a positive base", () => {
  for (const [name, a] of [["zero", 0], ["missing", null], ["negative", -4]] as const) {
    it(`a ${name} base leaves that series out with a note and still draws the others`, () => {
      const { container } = render(<IndexChart data={rows(a)} x="m" series={["a", "b"]} />);
      const text = container.textContent ?? "";
      expect(text).toContain(`"a" is left out`);
      expect(text).toContain(name === "missing" ? "missing" : name);
      expect(text).toContain("b from 100 to 150");
      expect(text).not.toMatch(/a from|−200|NaN|Infinity/);
      expect(container.querySelector(".clui-message")).toBeNull();
    });
  }
  it("shows a message when no series can be indexed", () => {
    const { container } = render(<IndexChart data={[{ m: "Jan", a: 0 }, { m: "Feb", a: 3 }]} x="m" series={["a"]} />);
    expect(container.querySelector(".clui-message")?.textContent).toContain("No series has a positive value");
  });
});

describe("impossible dates are rejected, not rolled over", () => {
  it.each(["2026-02-30", "2026/02/30", "02/30/2026", "2026-13-01"])("%s", (d) => expect(parseDate(d)).toBeNull());
});
