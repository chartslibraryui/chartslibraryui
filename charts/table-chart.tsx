"use client";
// table-chart.tsx · ChartslibraryUI 1.5.1 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import { useMemo, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { arrowGlyph, toneOf, toneText, toneWord, type Favorable } from "./core/color";
import { downloadCSV } from "./core/frame";
import type { Row } from "./core/data";
import { applyFormatDefaults, formatValue, type FormatInput } from "./core/format";
import { useChartsConfig } from "./core/provider";
import { Sparkline } from "./sparkline";

export type TableColumnType = "text" | "number" | "bar" | "delta" | "sparkline";

export interface TableChartColumn {
  key: string;
  label: string;
  type?: TableColumnType;
  format?: FormatInput;
  /**
   * For "delta" columns (values that are already a change, e.g. growth 0.14 = +14%): is up good?
   * Use format "pp" when the value is a difference between two percentages.
   */
  favorable?: Favorable;
  /** Allow sorting by this column. Default true except sparklines. */
  sortable?: boolean;
  width?: number | string;
}

export interface TableChartProps<T extends object = Row> {
  /** Rows to draw, one object per row (any object type, interfaces included). See the Data section for the shape. */
  data: T[];
  /** Column definitions: key, label, type ("text", "number", "bar", "delta", "sparkline") and format. */
  columns: TableChartColumn[];
  /** Chart title. State the takeaway; it is also the accessible name. */
  title?: ReactNode;
  /** What is measured: metric, unit and period. */
  subtitle?: ReactNode;
  /** Data source, shown in the footer. */
  source?: ReactNode;
  /** Initial sort. */
  sortBy?: { key: string; dir: "asc" | "desc" };
  /** Optional totals row (pass the row object). */
  totals?: Row;
  /** Extra class names on the chart's outer element. */
  className?: string;
  /** Inline styles on the chart's outer element. */
  style?: CSSProperties;
  /** Show a CSV download button. */
  csv?: boolean;
}

/**
 * A table that is also a chart: inline bars on a shared scale, signed deltas coloured by `favorable`, and trend
 * sparklines. A real HTML table, so it's accessible and copy-pasteable by default.
 */
export function TableChart<T extends object = Row>(props: TableChartProps<T>): ReactElement;
export function TableChart({ data, columns: columnsIn, title, subtitle, source, sortBy, totals, className, style, csv = true }: TableChartProps) {
  const cfg = useChartsConfig();
  // each column's format gets the ChartsProvider locale and currency
  const columns = useMemo(() => columnsIn.map((c) => ({ ...c, format: applyFormatDefaults(c.format, cfg) })), [columnsIn, cfg]);
  const [sort, setSort] = useState(sortBy ?? null);
  const rows = useMemo(() => {
    const out = Array.isArray(data) ? [...data] : [];
    if (sort) {
      out.sort((a, b) => {
        const av = a?.[sort.key];
        const bv = b?.[sort.key];
        const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av ?? "").localeCompare(String(bv ?? ""));
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return out;
  }, [data, sort]);
  const maxes = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of columns)
      if (c.type === "bar") m[c.key] = Math.max(0, ...rows.map((r) => (typeof r?.[c.key] === "number" ? Math.abs(r[c.key] as number) : 0)));
    return m;
  }, [columns, rows]);

  if (!Array.isArray(data) || !data.length)
    return (
      <figure className={["clui", className].filter(Boolean).join(" ")} style={style}>
        {title && <h3 className="clui-title">{title}</h3>}
        <div className="clui-message" style={{ minHeight: 120 }} role="alert">
          <div className="clui-message-title">No data to display</div>
        </div>
      </figure>
    );

  const header = (c: TableChartColumn) => {
    const sortable = c.sortable ?? c.type !== "sparkline";
    const dir = sort?.key === c.key ? sort.dir : null;
    const align = c.type && c.type !== "text" ? "right" : "left";
    return (
      <th key={c.key} scope="col" data-align={align} style={{ width: c.width }} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}>
        {sortable ? (
          <button
            type="button"
            onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === "desc" ? "asc" : "desc" } : { key: c.key, dir: "desc" }))}
            style={{ font: "inherit", color: "inherit", background: "none", border: 0, padding: 0, cursor: "pointer" }}
          >
            {c.label}
            <span aria-hidden style={{ opacity: dir ? 1 : 0.3, marginLeft: 4 }}>
              {dir === "asc" ? "↑" : dir === "desc" ? "↓" : "↕"}
            </span>
          </button>
        ) : (
          c.label
        )}
      </th>
    );
  };

  const cell = (c: TableChartColumn, r: Row, isTotal = false): ReactNode => {
    const v = r?.[c.key];
    switch (c.type) {
      case "number":
        return formatValue(v as number, c.format, { context: "table" });
      case "bar": {
        const num = typeof v === "number" ? v : null;
        const share = num !== null && maxes[c.key] ? Math.abs(num) / maxes[c.key] : 0;
        return (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, justifyContent: "flex-end", width: "100%" }}>
            <span>{formatValue(num, c.format, { context: "table" })}</span>
            {!isTotal && (
              <span aria-hidden style={{ width: 80, height: 8, background: "var(--clui-grid)", borderRadius: 2, flexShrink: 0, overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${share * 100}%`, background: num !== null && num < 0 ? "var(--clui-context)" : "var(--clui-s1)", borderRadius: 2 }} />
              </span>
            )}
          </span>
        );
      }
      case "delta": {
        const num = typeof v === "number" ? v : null;
        const tone = toneOf(num, c.favorable ?? "up");
        return (
          <span style={{ color: toneText(tone) }}>
            <span aria-hidden style={{ fontSize: 8, marginRight: 3 }}>
              {arrowGlyph(num)}
            </span>
            {formatValue(num, c.format, { context: "table", signed: true })}
            <span className="clui-sr"> ({toneWord(tone)})</span>
          </span>
        );
      }
      case "sparkline":
        return Array.isArray(v) ? (
          <span style={{ display: "inline-block", width: 90, verticalAlign: "middle" }}>
            <Sparkline data={v as number[]} height={22} label={c.label} format={c.format} />
          </span>
        ) : (
          "–"
        );
      default:
        return v === null || v === undefined ? "–" : String(v);
    }
  };

  const exportTable = {
    columns: columns.filter((c) => c.type !== "sparkline").map((c) => ({ key: c.key, label: c.label })),
    rows,
  };

  return (
    <figure className={["clui", className].filter(Boolean).join(" ")} style={style}>
      {(title || subtitle || csv) && (
        <div className="clui-head">
          <div className="clui-head-text">
            {title && <h3 className="clui-title">{title}</h3>}
            {subtitle && <p className="clui-subtitle">{subtitle}</p>}
          </div>
          {csv && (
            <div className="clui-toolbar">
              <button type="button" className="clui-tool" onClick={() => downloadCSV(exportTable, "table.csv")} aria-label="Download data as CSV">
                CSV
              </button>
            </div>
          )}
        </div>
      )}
      <div className="clui-table-wrap" style={{ border: 0 }}>
        <table className="clui-table" style={{ fontSize: 13 }}>
          <thead>
            <tr>{columns.map(header)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {columns.map((c, j) =>
                  j === 0 ? (
                    <th key={c.key} scope="row" data-align="left">
                      {cell(c, r)}
                    </th>
                  ) : (
                    <td key={c.key} data-align={c.type && c.type !== "text" ? "right" : "left"}>
                      {cell(c, r)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
          {totals && (
            <tfoot>
              <tr style={{ fontWeight: 600 }}>
                {columns.map((c, j) => (
                  <td key={c.key} data-align={j === 0 || !c.type || c.type === "text" ? "left" : "right"} style={{ borderTop: "1px solid var(--clui-axis)" }}>
                    {c.type === "sparkline" ? "" : cell(c, totals, true)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {source && (
        <figcaption className="clui-foot">
          <span className="clui-source">Source: {source}</span>
        </figcaption>
      )}
    </figure>
  );
}
