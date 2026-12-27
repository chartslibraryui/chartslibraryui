// CHA-148: Likert answers off the scale ("Don't know", "N/A") are drawn apart and left out of the shares and the net.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LikertChart, likertShares } from "../../charts/likert-chart";

const sr = (c: HTMLElement) => c.querySelector(".clui-sr[id$='-s']")?.textContent ?? "";
const svgOf = (c: HTMLElement) => (c.querySelector("figure svg")?.outerHTML ?? "").replace(/_r_[\w]+_|:r[\w]+:|clui-[\w-]*?r\w+/g, "ID");

const rows = [
  { q: "Goals", sd: 10, d: 10, n: 20, a: 30, sa: 30, dk: 25 },
  { q: "Tools", sd: 20, d: 20, n: 20, a: 20, sa: 20, dk: 0 },
];
const responses = ["sd", "d", "n", "a", "sa", "dk"];
const labels = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree", "Don't know"];

describe("likertShares", () => {
  it("computes scale shares without the separate answers", () => {
    const s = likertShares([10, 10, 20, 30, 30], [25]);
    expect(s.total).toBe(100);
    expect(s.shares).toEqual([0.1, 0.1, 0.2, 0.3, 0.3]);
    expect(s.net).toBeCloseTo(0.4);
    expect(s.sepShares).toEqual([0.2]); // 25 of 125 answers
  });
  it("keeps the old shares when nothing is separate", () => {
    const s = likertShares([1, 1, 2]);
    expect(s.shares).toEqual([0.25, 0.25, 0.5]);
    expect(s.sepShares).toEqual([]);
    expect(s.net).toBe(0.25);
  });
  it("treats missing separate counts as zero", () => {
    expect(likertShares([1, 1], [null, 2]).sepShares).toEqual([0, 0.5]);
  });
});

describe("LikertChart separate", () => {
  it("shows a separate-only row without inventing a net score", () => {
    const data = [{ q: "Tools", no: 0, yes: 0, dk: 3 }];
    const { container } = render(<LikertChart width={600} data={data} label="q" responses={["no", "yes"]} separate={["dk"]} />);
    expect(sr(container)).toContain("Tools: all answers are shown separately, dk 100%");
    expect(container.textContent).not.toContain("without any answers");
    expect(container.querySelector("figure svg")?.textContent).toContain("100%");
    expect(sr(container)).not.toContain("Net 0");
  });

  it("counts only truly empty rows when several answers are separate", () => {
    const data = [{ q: "A", dk: 3, na: 1 }, { q: "B", dk: 0, na: 0 }];
    const { container } = render(<LikertChart width={600} data={data} label="q" responses={["no", "yes"]} separate={["dk", "na"]} />);
    expect(sr(container)).toContain("A: all answers are shown separately, dk 75%, na 25%");
    expect(container.textContent).toContain("1 row without any answers");
  });

  it("draws the same chart as before when separate is not set", () => {
    const a = render(<LikertChart width={600} data={rows} label="q" responses={responses.slice(0, 5)} />);
    const b = render(<LikertChart width={600} data={rows} label="q" responses={responses.slice(0, 5)} separate={[]} />);
    expect(svgOf(b.container)).toBe(svgOf(a.container));
  });
  it("leaves Don't know out of the net and names it in the summary", () => {
    const { container } = render(<LikertChart width={600} data={rows} label="q" responses={responses} responseLabels={labels} separate={["dk"]} />);
    const text = sr(container);
    expect(text).toContain("on a 5-point scale");
    expect(text).toContain("Don't know is shown apart as a share of all answers, outside the bars and the Net.");
    expect(text).toContain("Goals: Net +40, Don't know 20%");
    expect(text).toContain("Tools: Net 0, Don't know 0%");
  });
  it("counts a separate key as part of the scale without the prop", () => {
    const { container } = render(<LikertChart width={600} data={rows} label="q" responses={responses} responseLabels={labels} />);
    expect(sr(container)).toContain("on a 6-point scale");
  });
  it("puts the separate answer in the table, before the net", () => {
    const { container } = render(<LikertChart width={600} data={rows} label="q" responses={responses} responseLabels={labels} separate={["dk"]} {...({ defaultView: "table" } as object)} />);
    const heads = [...container.querySelectorAll("thead th")].map((th) => th.textContent);
    expect(heads).toEqual(["q", "Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree", "Don't know", "Net"]);
    expect([...container.querySelectorAll("tbody tr")][0]?.textContent).toContain("25");
  });
  it("draws the separate answer in its own column with a header and a share", () => {
    const { container } = render(<LikertChart width={600} data={rows} label="q" responses={responses} responseLabels={labels} separate={["dk"]} />);
    const texts = [...container.querySelectorAll("figure svg text")].map((t) => t.textContent);
    expect(texts).toContain("Don't know");
    expect(texts).toContain("20%");
    expect(container.textContent).toContain("Don't know"); // legend
  });
  it("reads a separate key that is not in responses, named by its key", () => {
    const { container } = render(<LikertChart width={600} data={rows} label="q" responses={responses.slice(0, 5)} separate={["dk"]} />);
    expect(sr(container)).toContain("Goals: Net +40, dk 20%");
  });
  it("lists several separate answers", () => {
    const data = [{ q: "A", n: 1, y: 3, dk: 1, na: 1 }];
    const { container } = render(<LikertChart width={600} data={data} label="q" responses={["n", "y", "dk", "na"]} responseLabels={["No", "Yes", "Don't know", "N/A"]} separate={["dk", "na"]} />);
    const text = sr(container);
    expect(text).toContain("Don't know and N/A are shown apart");
    expect(text).toContain("A: Net +50, Don't know 17%, N/A 17%");
  });
});
