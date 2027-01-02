"use client";
// table-chart.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode, type UIEvent } from "react";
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
  /** A search box that keeps the rows whose text or number columns contain the query. */
  search?: boolean;
  /** Rows per page, with Previous/Next buttons. Leave out to show every row (or scroll with `maxHeight`). */
  pageSize?: number;
  /** Scroll inside the table above this height (px), with the header kept in view. Long tables render only the visible rows. */
  maxHeight?: number;
  /** Called when a row is clicked (or Enter is pressed on it), with its position in `data` and the row. */
  onSelect?: (e: { index: number; row: T }) => void;
}

/** Rows above which a scrolling table (maxHeight) renders only what is visible. */
const VIRTUAL_FROM = 120;

/**
 * A table that is also a chart: inline bars on a shared scale, signed deltas coloured by `favorable`, and trend
 * sparklines. A real HTML table, so it's accessible and copy-pasteable by default.
 */
export function TableChart<T extends object = Row>(props: TableChartProps<T>): ReactElement;
export function TableChart({
  data,
  columns: columnsIn,
  title,
  subtitle,
  source,
  sortBy,
  totals,
  className,
  style,
  csv = true,
  search = false,
  pageSize,
  maxHeight,
  onSelect,
}: TableChartProps) {
  const cfg = useChartsConfig();
  // each column's format gets the ChartsProvider locale and currency
  const columns = useMemo(() => columnsIn.map((c) => ({ ...c, format: applyFormatDefaults(c.format, cfg) })), [columnsIn, cfg]);
  const [sort, setSort] = useState(sortBy ?? null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  // rows keep their index in `data` so onSelect reports the original position
  const indexed = useMemo(() => (Array.isArray(data) ? data.map((row, index) => ({ row, index })) : []), [data]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return indexed;
    const searched = columns.filter((c) => c.type !== "sparkline");
    return indexed.filter(({ row }) => searched.some(({ key: k, format }) => {
      const v = row?.[k];
      if (v === null || v === undefined) return false;
      // what the reader sees counts too: "$1.2M" finds 1200000
      return String(v).toLowerCase().includes(q) || (typeof v === "number" && formatValue(v, format, { context: "table" }).toLowerCase().includes(q));
    }));
  }, [indexed, query, columns]);
  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const empty = (v: unknown) => v === null || v === undefined || v === "" || (typeof v === "number" && !Number.isFinite(v));
    return [...filtered].sort((a, b) => {
      const av = a.row?.[sort.key];
      const bv = b.row?.[sort.key];
      // missing values always go last, whatever the direction
      if (empty(av) || empty(bv)) return empty(av) === empty(bv) ? 0 : empty(av) ? 1 : -1;
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort]);
  const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const pageNow = Math.min(page, pages - 1);
  const visibleRows = pageSize ? sorted.slice(pageNow * pageSize, (pageNow + 1) * pageSize) : sorted;
  const rows = useMemo(() => sorted.map((r) => r.row), [sorted]);

  // virtual rows: a scrolling table with many rows draws only the rows in view (plus a margin)
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [rowH, setRowH] = useState(33);
  const virtual = !!maxHeight && !pageSize && visibleRows.length > VIRTUAL_FROM;
  useLayoutEffect(() => {
    if (!virtual) return;
    const tr = wrapRef.current?.querySelector("tbody tr:not([data-spacer])");
    const h = tr?.getBoundingClientRect().height;
    if (h && Math.abs(h - rowH) > 0.5) setRowH(h);
  }, [virtual, rowH, visibleRows.length]);
  const first = virtual ? Math.max(0, Math.floor(scrollTop / rowH) - 10) : 0;
  const count = virtual ? Math.ceil((maxHeight ?? 0) / rowH) + 20 : visibleRows.length;
  const drawn = visibleRows.slice(first, first + count);
  const padTop = virtual ? first * rowH : 0;
  const padBottom = virtual ? Math.max(0, (visibleRows.length - first - drawn.length) * rowH) : 0;
  const maxes = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of columns) {
      if (c.type !== "bar") continue;
      let max = 0;
      // every row, not the filtered ones: bars keep their length while someone searches
      for (const { row } of indexed) {
        const value = row?.[c.key];
        if (typeof value === "number") max = Math.max(max, Math.abs(value));
      }
      m[c.key] = max;
    }
    return m;
  }, [columns, indexed]);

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
            onClick={() => {
              setPage(0);
              setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === "desc" ? "asc" : "desc" } : { key: c.key, dir: "desc" }));
            }}
            style={{ font: "inherit", color: "inherit", background: "none", border: 0, padding: 0, cursor: "pointer" }}
          >
            {c.label}
            <span aria-hidden style={{ opacity: dir ? 1 : 0.9, marginLeft: 4 }}>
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
      {(title || subtitle || csv || search) && (
        <div className="clui-head">
          <div className="clui-head-text">
            {title && <h3 className="clui-title">{title}</h3>}
            {subtitle && <p className="clui-subtitle">{subtitle}</p>}
          </div>
          {(csv || search) && (
            <div className="clui-toolbar">
              {search && (
                <input
                  type="search"
                  className="clui-tool clui-search"
                  placeholder="Search"
                  aria-label="Search the table"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
              )}
              {csv && (
                <button type="button" className="clui-tool" onClick={() => downloadCSV(exportTable, "table.csv")} aria-label="Download data as CSV">
                  CSV
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {search && query && (
        <p className="clui-table-count" role="status">
          {sorted.length} of {indexed.length} rows
        </p>
      )}
      <div
        ref={wrapRef}
        className="clui-table-wrap"
        style={{ border: 0, maxHeight }}
        tabIndex={maxHeight ? 0 : undefined}
        onScroll={virtual ? (e: UIEvent<HTMLDivElement>) => setScrollTop(e.currentTarget.scrollTop) : undefined}
      >
        <table className="clui-table" style={{ fontSize: 13 }} aria-rowcount={virtual ? visibleRows.length + 1 : undefined}>
          <thead>
            <tr>{columns.map(header)}</tr>
          </thead>
          <tbody>
            {padTop > 0 && (
              <tr data-spacer aria-hidden style={{ height: padTop }}>
                <td colSpan={columns.length} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
            {drawn.map(({ row: r, index }, i) => (
              <tr
                key={index}
                aria-rowindex={virtual ? first + i + 2 : undefined}
                data-selectable={onSelect ? "" : undefined}
                tabIndex={onSelect ? 0 : undefined}
                onClick={onSelect ? () => onSelect({ index, row: r }) : undefined}
                onKeyDown={
                  onSelect
                    ? (e: KeyboardEvent) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect({ index, row: r });
                        }
                      }
                    : undefined
                }
              >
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
            {padBottom > 0 && (
              <tr data-spacer aria-hidden style={{ height: padBottom }}>
                <td colSpan={columns.length} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={columns.length} data-align="left" style={{ color: "var(--clui-ink-2)" }}>
                  No rows match “{query}”.
                </td>
              </tr>
            )}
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
      {pageSize && pages > 1 && (
        <nav className="clui-pager" aria-label="Table pages">
          <button type="button" className="clui-tool" disabled={pageNow === 0} onClick={() => setPage(pageNow - 1)}>
            Previous
          </button>
          <span role="status">
            {pageNow * pageSize + 1}–{Math.min(sorted.length, (pageNow + 1) * pageSize)} of {sorted.length}
          </span>
          <button type="button" className="clui-tool" disabled={pageNow >= pages - 1} onClick={() => setPage(pageNow + 1)}>
            Next
          </button>
        </nav>
      )}
      {source && (
        <figcaption className="clui-foot">
          <span className="clui-source">Source: {source}</span>
        </figcaption>
      )}
    </figure>
  );
}
