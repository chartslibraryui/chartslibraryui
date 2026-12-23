"use client";
// index-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactElement } from "react";
import { SeriesChart, normalizeSeries, type SeriesChartProps } from "./core/series";
import { localizedIssue, type Issue, type Row } from "./core/data";
import { ChartMessage } from "./core/frame";

export interface IndexChartProps<T extends object = Row> extends Omit<SeriesChartProps<T>, "format" | "zero"> {
  /** Reports the original row in row and the rebased values in details. */
  onSelect?: SeriesChartProps<T>["onSelect"];
  /** x value of the base period. Default: the first row. Every series equals 100 there. */
  base?: string | number;
}

/**
 * Measures in different units, or of very different size, rebased to 100 at a common period. Their growth can then
 * be compared on one honest axis instead of a dual axis.
 */
export function IndexChart<T extends object = Row>(props: IndexChartProps<T>): ReactElement;
export function IndexChart({ base, data, series, x, references = [], ...props }: IndexChartProps) {
  const defs = normalizeSeries(series);
  const keyList = defs.map((d) => d.key).join("|");
  const { rows, issues, usable } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { rows: [] as Row[], issues, usable: new Set<string>() };
    const bi = base === undefined ? 0 : data.findIndex((r) => String(r?.[x]) === String(base));
    if (bi < 0) {
      issues.push({ level: "error", message: `Base period "${base}" is not in the data.` });
      return { rows: [] as Row[], issues, usable: new Set<string>() };
    }
    const baseRow = data[bi];
    // A series can only be indexed from a positive base: 0 or missing can't be divided by, and a negative base
    // flips every sign (−4 → +8 would read "100 → −200"). Such a series is left out with a note; the rest still draw.
    const usable = new Set<string>();
    for (const s of defs) {
      const b = baseRow?.[s.key];
      if (typeof b === "number" && Number.isFinite(b) && b > 0) usable.add(s.key);
      else
        issues.push({
          level: "warning",
          ...localizedIssue(
            `"${s.label}" is left out: its base-period value (${String(baseRow?.[x])}) is ${typeof b === "number" && Number.isFinite(b) ? (b === 0 ? "zero" : "negative") : "missing"}, so it can't be indexed to 100.`,
            `« ${s.label} » est ignorée. La valeur de référence (${String(baseRow?.[x])}) est absente, nulle ou négative. L’indexation à 100 exige une valeur positive.`,
            `„${s.label}“ wurde ausgelassen. Der Basiswert (${String(baseRow?.[x])}) fehlt, ist null oder negativ. Für den Index 100 ist ein positiver Basiswert nötig.`,
          ),
        });
    }
    if (!usable.size) {
      issues.push({ level: "error", message: `No series has a positive value at the base period (${String(baseRow?.[x])}), so nothing can be indexed.` });
      return { rows: [] as Row[], issues, usable };
    }
    const rows = data.map((r) => {
      const out: Row = { [x]: r?.[x] };
      for (const s of defs) {
        if (!usable.has(s.key)) continue;
        const v = r?.[s.key];
        const b = baseRow[s.key] as number;
        out[s.key] = typeof v === "number" && Number.isFinite(v) ? (v / b) * 100 : null;
      }
      return out;
    });
    return { rows, issues, usable };
  }, [data, base, x, keyList]); // eslint-disable-line react-hooks/exhaustive-deps

  const sourceRows = useMemo(() => new Map(rows.map((row, i) => [row, data[i]])), [rows, data]);
  const onSelect = props.onSelect;
  if (issues.some((i) => i.level === "error"))
    return (
      <figure className="clui">
        {props.title && <h3 className="clui-title">{props.title}</h3>}
        <ChartMessage issues={issues} height={props.height ?? 280} />
      </figure>
    );

  return (
    <SeriesChart
      kind="line"
      summaryName="index"
      {...props}
      data={rows}
      onSelect={onSelect ? (event) => onSelect({
        ...event,
        row: event.row && sourceRows.get(event.row),
        details: event.row,
      }) : undefined}
      x={x}
      series={defs.filter((d) => usable.has(d.key))}
      extraIssues={issues}
      format={{ kind: "number", decimals: 0 }}
      zero={false}
      references={[{ value: 100, label: "Base = 100" }, ...references]}
    />
  );
}
