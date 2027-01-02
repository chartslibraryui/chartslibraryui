"use client";
// heatmap.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactNode, type ReactElement } from "react";
import { AXIS_FONT } from "./core/axis";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatValue, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, useActiveIndex, type FrameProps } from "./core/frame";
import { divergingStep, sequentialStep } from "./core/scale";
import { textWidth, thinLabels, truncate, plural, agree } from "./core/text";
import { useWords } from "./core/words";

export interface HeatmapProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the original row for a cell. An empty cell has no row. For duplicate cells, the last row is used. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Long-format rows: one row per cell. */
  data: T[];
  /** Key of the row label (y). */
  row: string;
  /** Key of the column label (x). */
  column: string;
  /** Key of the cell value. */
  value: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** "sequential" for magnitude (default); "diverging" for above/below a centre (e.g. variance to plan). */
  scale?: "sequential" | "diverging";
  /** Diverging centre. Default 0. */
  center?: number;
  /** Fixed colour domain [min, max]; values beyond it take the end colour (the legend says so). */
  domain?: [number, number];
  /** Print values in cells when they fit. Default "auto". */
  labels?: boolean | "auto";
  /** Explicit column order. Default: order of first appearance. */
  columnOrder?: string[];
  /** Explicit row order. Default: order of first appearance. */
  rowOrder?: string[];
  /** Cell height in px. Default 28. */
  cellHeight?: number;
}

/**
 * A grid of values coloured by magnitude: market by week, hour by weekday, item by month. Missing cells are hatched
 * and say L.noData, never shown as zero. Use a diverging scale only when the centre means something.
 */
export function Heatmap<T extends object = Row>(props: HeatmapProps<T>): ReactElement;
export function Heatmap({
  data,
  row,
  column,
  value,
  format: formatIn,
  scale = "sequential",
  center = 0,
  domain,
  labels = "auto",
  columnOrder,
  rowOrder,
  cellHeight = 28,
  height: hProp,
  ...frame
}: HeatmapProps) {
  const format = useFormat(formatIn);
  const prep = useMemo(() => {
    const issues: Issue[] = [];
    const cellRows = new Map<string, Row>();
    if (!Array.isArray(data) || !data.length) return { rowsL: [] as string[], colsL: [] as string[], cells: new Map<string, number | null>(), issues: [{ level: "error", message: "No data to display." }] as Issue[], lo: 0, hi: 1, cellRows };
    const rowsL: string[] = rowOrder ? [...rowOrder] : [];
    const colsL: string[] = columnOrder ? [...columnOrder] : [];
    const cells = new Map<string, number | null>();
    let invalid = 0;
    let dups = 0;
    for (const d of data) {
      const r = String(d?.[row] ?? "");
      const c = String(d?.[column] ?? "");
      if (!rowsL.includes(r)) rowsL.push(r);
      if (!colsL.includes(c)) colsL.push(c);
      const n = readNum(d?.[value]);
      if (n.state === "invalid") invalid++;
      const k = `${r}\u0000${c}`;
      if (cells.has(k)) dups++;
      cells.set(k, n.value);
      cellRows.set(k, d);
    }
    if (invalid) issues.push({ level: "error", message: `${plural(invalid, "cell value")} ${agree(invalid, "are")} not numbers.` });
    if (dups) issues.push({ level: "warning", ...localizedIssue(
      `${plural(dups, "duplicate cell")}; the last value is shown. Aggregate first.`,
      `Cellules en double : ${dups}. La dernière valeur est affichée. Regroupez les données au préalable si nécessaire.`,
      `Doppelte Zellen: ${dups}. Der letzte Wert wird angezeigt. Fassen Sie die Daten bei Bedarf vorher zusammen.`,
    ) });
    const vals = [...cells.values()].filter((v): v is number => v !== null);
    const missing = rowsL.length * colsL.length - vals.length;
    if (missing > 0) issues.push({ level: "note", ...localizedIssue(
      `${plural(missing, "cell")} ${agree(missing, "have")} no data and ${agree(missing, "are")} hatched.`,
      `Cellules sans données hachurées : ${missing}.`,
      `Zellen ohne Daten sind schraffiert. Anzahl: ${missing}.`,
    ) });
    let lo = domain?.[0] ?? Math.min(...vals);
    let hi = domain?.[1] ?? Math.max(...vals);
    if (!vals.length) {
      lo = 0;
      hi = 1;
    }
    if (domain && vals.some((v) => v < domain[0] || v > domain[1]))
      issues.push({ level: "note", ...localizedIssue(
        "Some values fall outside the colour range and take the end colour.",
        "Certaines valeurs sont hors de l’échelle de couleurs et prennent la couleur de son extrémité.",
        "Einige Werte liegen außerhalb der Farbskala und erhalten die Randfarbe.",
      ) });
    return { rowsL, colsL, cells, issues, lo, hi, cellRows };
  }, [data, row, column, value, domain, columnOrder, rowOrder]);

  const { rowsL, colsL, cells, lo, hi } = prep;
  const maxAbs = Math.max(Math.abs(lo - center), Math.abs(hi - center));
  const step = (v: number) => (scale === "diverging" ? divergingStep(v, maxAbs, center) : sequentialStep(v, lo, hi, 7));
  const fill = (v: number | null | undefined) => (v === null || v === undefined ? "url(#clui-hatch)" : scale === "diverging" ? tokens.div(step(v)) : tokens.seq(step(v)));
  const ink = (v: number | null | undefined) => (v === null || v === undefined ? "var(--clui-ink-2)" : scale === "diverging" ? tokens.divInk(step(v)) : tokens.seqInk(step(v)));
  const height = hProp ?? rowsL.length * cellHeight + 56;
  const table = {
    columns: [{ key: "__r", label: row }, ...colsL.map((c) => ({ key: c, label: c, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) }))],
    rows: rowsL.map((r) => ({ __r: r, ...Object.fromEntries(colsL.map((c) => [c, cells.get(`${r}\u0000${c}`) ?? null])) })),
  };
  const summary = `Heatmap of ${rowsL.length} rows by ${colsL.length} columns, values from ${formatValue(lo, format)} to ${formatValue(hi, format)}.`;

  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={prep.issues} table={table} summary={summary}>
      {({ width }) => (
        <HeatGrid
          width={width}
          height={height}
          rows={rowsL}
          cols={colsL}
          get={(r, c) => cells.get(`${r}\u0000${c}`)}
          getRow={(r, c) => prep.cellRows.get(r + '\u0000' + c)}
          fill={fill}
          ink={ink}
          format={format}
          labels={labels}
          legend={<RampLegend scale={scale} lo={lo} hi={hi} center={center} format={format} />}
        />
      )}
    </ChartFrame>
  );
}

/** Shared grid renderer for heatmaps and cohort tables. */
export function HeatGrid({
  width,
  height,
  rows,
  cols,
  get,
  getRow,
  fill,
  ink,
  format: formatIn,
  labels,
  legend,
  rowMeta,
  rowMetaLabel,
  colHeader,
  footerRow}: {
  width: number;
  height: number;
  rows: string[];
  cols: string[];
  get: (r: string, c: string, rowIndex: number, colIndex: number) => number | null | undefined;
  getRow?: (r: string, c: string, rowIndex: number, colIndex: number) => object | undefined;
  fill: (v: number | null | undefined) => string;
  ink: (v: number | null | undefined) => string;
  format?: FormatInput;
  labels: boolean | "auto";
  legend?: ReactNode;
  rowMeta?: (r: string, rowIndex: number) => string;
  rowMetaLabel?: string;
  colHeader?: string;
  footerRow?: { label: string; values: (number | null)[] };
}) {
  const format = useFormat(formatIn);
  const L = useWords();
  const n = rows.length * cols.length;
  const { active, setActive, keyProps } = useActiveIndex(n, {
    columns: cols.length,
    describe: (i) => {
      const rowIndex = Math.floor(i / cols.length);
      const colIndex = i % cols.length;
      return { row: getRow?.(rows[rowIndex], cols[colIndex], rowIndex, colIndex) };
    },
  });
  const labelW = Math.min(
    Math.max(...rows.map((r) => textWidth(r, AXIS_FONT)), footerRow ? textWidth(footerRow.label, AXIS_FONT) * 1.08 : 0, 24) + 18,
    width * 0.28,
  );
  const metaW = rowMeta ? Math.max(44, Math.max(...rows.map((r, i) => textWidth(rowMeta(r, i), AXIS_FONT))) + 14) : 0;
  const left = labelW + metaW;
  // a column header sits on its own line above the column labels
  const top = colHeader ? 36 : 22;
  const legendH = legend ? 30 : 0;
  const allRows = footerRow ? rows.length + 1 : rows.length;
  const cellH = Math.max(14, (height - top - legendH - (footerRow ? 6 : 0)) / Math.max(1, allRows));
  const cellW = Math.max(6, (width - left) / Math.max(1, cols.length));
  const gap = cellW > 10 ? 2 : 1;
  const colLabelsKeep = thinLabels(cols.map((_, j) => left + j * cellW + cellW / 2), cols, AXIS_FONT, 6);
  const showLabels = (labels === true || labels === "auto") && cellW >= 34 && cellH >= 18;
  const a = active !== null ? { r: Math.floor(active / cols.length), c: active % cols.length } : null;
  // without a format, every cell gets the same number of decimals: "−2.0" next to "1.1", not "−2" next to "1.10"
  const decimals = useMemo(() => {
    if (format !== undefined) return undefined;
    let most = 0;
    for (const [i, r] of rows.entries()) for (const [j, c] of cols.entries()) {
      const v = get(r, c, i, j);
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      if (Math.abs(v) >= 1000) return undefined;
      most = Math.max(most, (String(Number(v.toFixed(2))).split(".")[1] ?? "").length);
    }
    return most;
  }, [rows, cols, get, format]);
  const cellText = (v: number | null | undefined) => (v === null || v === undefined ? "" : formatValue(v, format, decimals === undefined ? undefined : { decimals }));

  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Heatmap grid. Use arrow keys to move between cells." {...keyProps}>
        <defs>
          <pattern id="clui-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" style={{ fill: "var(--clui-surface)" }} />
            <line x1="0" y1="0" x2="0" y2="6" style={{ stroke: "var(--clui-grid)" }} strokeWidth="3" />
          </pattern>
        </defs>
        {colHeader && (
          <text x={left} y={10} className="clui-annot">
            {colHeader}
          </text>
        )}
        {rowMeta && (
          <text x={labelW + metaW - 8} y={top - 6} textAnchor="end" className="clui-annot">
            {rowMetaLabel}
          </text>
        )}
        {cols.map((c, j) =>
          colLabelsKeep[j] ? (
            <text key={c} x={left + j * cellW + cellW / 2} y={top - 6} textAnchor="middle" className="clui-tick">
              {truncate(c, Math.max(cellW * 2, 30), AXIS_FONT)}
            </text>
          ) : null,
        )}
        {rows.map((r, i) => (
          <g key={i}>
            <text x={labelW - 10} y={top + i * cellH + cellH / 2} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
              {truncate(r, labelW - 14, AXIS_FONT)}
            </text>
            {rowMeta && (
              <text x={labelW + metaW - 8} y={top + i * cellH + cellH / 2} dy="0.32em" textAnchor="end" className="clui-tick">
                {rowMeta(r, i)}
              </text>
            )}
            {cols.map((c, j) => {
              const v = get(r, c, i, j);
              const x = left + j * cellW;
              const y = top + i * cellH;
              const txt = cellText(v);
              return (
                <g key={c} onPointerEnter={() => setActive(i * cols.length + j)} onPointerLeave={() => setActive(null)}>
                  <rect x={x + gap / 2} y={y + gap / 2} width={cellW - gap} height={cellH - gap} rx={2} style={{ fill: fill(v) }} />
                  {showLabels && txt && textWidth(txt, 10.5) < cellW - 6 && (
                    <text x={x + cellW / 2} y={y + cellH / 2} dy="0.32em" textAnchor="middle" style={{ fontSize: 10.5, fill: ink(v), fontVariantNumeric: "tabular-nums" }} aria-hidden>
                      {txt}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
        {footerRow && (
          <g>
            <text x={labelW - 10} y={top + rows.length * cellH + 6 + cellH / 2} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)", fontWeight: 600 }}>
              {truncate(footerRow.label, labelW - 12, AXIS_FONT)}
            </text>
            {footerRow.values.map((v, j) => {
              const x = left + j * cellW;
              const y = top + rows.length * cellH + 6;
              return (
                <g key={j}>
                  <rect x={x + gap / 2} y={y + gap / 2} width={cellW - gap} height={cellH - gap} rx={2} style={{ fill: v === null ? "transparent" : "var(--clui-grid)" }} />
                  {v !== null && showLabels && (
                    <text x={x + cellW / 2} y={y + cellH / 2} dy="0.32em" textAnchor="middle" style={{ fontSize: 10.5, fontWeight: 600, fill: "var(--clui-ink)" }}>
                      {cellText(v)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}
        {a && (
          <rect x={left + a.c * cellW} y={top + a.r * cellH} width={cellW} height={cellH} fill="none" style={{ stroke: "var(--clui-ink)" }} strokeWidth={2} rx={2} pointerEvents="none" />
        )}
      </svg>
      {legend && <div style={{ position: "absolute", left, bottom: 0 }}>{legend}</div>}
      {a && (
        <ChartTooltip row={getRow?.(rows[a.r], cols[a.c], a.r, a.c)}
          x={left + a.c * cellW + cellW / 2}
          y={top + a.r * cellH + cellH / 2}
          width={width}
          height={height}
          data={{
            title: `${rows[a.r]} · ${cols[a.c]}`,
            rows: [{ label: L.value, value: get(rows[a.r], cols[a.c], a.r, a.c) == null ? L.noData : formatValue(get(rows[a.r], cols[a.c], a.r, a.c), format, { context: "tooltip" }) }],
          }}
        />
      )}
    </>
  );
}

/** Discrete colour legend for sequential or diverging scales. */
export function RampLegend({ scale, lo, hi, center = 0, format: formatIn, capped = false }: { scale: "sequential" | "diverging"; lo: number; hi: number; center?: number; format?: FormatInput; capped?: boolean }) {
  const format = useFormat(formatIn);
  const steps = scale === "diverging" ? [-3, -2, -1, 0, 1, 2, 3] : [1, 2, 3, 4, 5, 6, 7];
  const maxAbs = Math.max(Math.abs(lo - center), Math.abs(hi - center));
  const left = scale === "diverging" ? formatValue(center - maxAbs, format) : formatValue(lo, format);
  const right = scale === "diverging" ? formatValue(center + maxAbs, format) : `${capped ? "≥ " : ""}${formatValue(hi, format)}`;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--clui-ink-2)" }} aria-hidden>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{left}</span>
      <span style={{ display: "flex", gap: 1 }}>
        {steps.map((s) => (
          <span key={s} style={{ width: 16, height: 10, borderRadius: 2, background: scale === "diverging" ? tokens.div(s) : tokens.seq(s) }} />
        ))}
      </span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{right}</span>
      {scale === "diverging" && <span style={{ marginLeft: 6 }}>centre {formatValue(center, format)}</span>}
    </div>
  );
}
