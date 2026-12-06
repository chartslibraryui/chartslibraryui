"use client";
// index-chart.tsx · ChartslibraryUI 1.6.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactElement } from "react";
import { SeriesChart, normalizeSeries, type SeriesChartProps } from "./core/series";
import type { Issue, Row } from "./core/data";
import { ChartMessage } from "./core/frame";

export interface IndexChartProps<T extends object = Row> extends Omit<SeriesChartProps<T>, "format" | "zero"> {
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
  const { rows, issues } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { rows: [] as Row[], issues };
    const bi = base === undefined ? 0 : data.findIndex((r) => String(r?.[x]) === String(base));
    if (bi < 0) {
      issues.push({ level: "error", message: `Base period "${base}" is not in the data.` });
      return { rows: [] as Row[], issues };
    }
    const baseRow = data[bi];
    for (const s of defs) {
      const b = baseRow?.[s.key];
      if (typeof b !== "number" || b === 0 || !Number.isFinite(b))
        issues.push({
          level: "error",
          message: `"${s.label}" has no usable value at the base period (${String(baseRow?.[x])}), so it can't be indexed.`,
        });
    }
    const rows = data.map((r) => {
      const out: Row = { [x]: r?.[x] };
      for (const s of defs) {
        const v = r?.[s.key];
        const b = baseRow?.[s.key];
        out[s.key] = typeof v === "number" && typeof b === "number" && b !== 0 ? (v / b) * 100 : (v ?? null);
      }
      return out;
    });
    return { rows, issues };
  }, [data, base, x, keyList]); // eslint-disable-line react-hooks/exhaustive-deps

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
      x={x}
      series={series}
      format={{ kind: "number", decimals: 0 }}
      zero={false}
      references={[{ value: 100, label: "Base = 100" }, ...references]}
    />
  );
}
