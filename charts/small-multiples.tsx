"use client";
// small-multiples.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactElement } from "react";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatValue, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, localPoint, useActiveIndex, type FrameProps } from "./core/frame";
import { areaPath, barPath, linePath, type MaybePoint } from "./core/path";
import { bandScale, linearScale, pointScale, valueDomain } from "./core/scale";
import { truncate, plural } from "./core/text";

export interface SmallMultiplesProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the period index and label. If one panel has a row for that period, row is the original and details holds the panel values. Otherwise row contains the computed values by panel. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Long-format rows: one row per (panel, x) pair. */
  data: T[];
  /** Key that splits rows into panels. */
  facet: string;
  /** Key of the x-axis value (category or date) in each row. */
  x: string;
  /** Key of the value in each row. */
  value?: string;
  /** Older name for `value`.
   * @aliasFor value
   */
  y: string;
  /** Mark used in every panel. Default "line". */
  kind?: "line" | "area" | "bar";
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Same y scale in every panel (default true). Turn off only when shapes matter more than levels, and say so. */
  sharedScale?: boolean;
  /** Minimum panel width. Columns are derived from the container width. */
  minPanelWidth?: number;
  /** Height of each panel's plot. */
  panelHeight?: number;
  /** Panel names to emphasise. */
  highlight?: string[];
  /** Panel order: data order (default) or by the last value. */
  order?: "data" | "last-desc" | "last-asc";
}

interface Panel {
  name: string;
  xs: string[];
  ys: (number | null)[];
  rows: (Row | undefined)[];
}

/**
 * One small chart per group on a shared scale, instead of a spaghetti chart with ten colours. Readers compare
 * shapes across panels at a glance. Hover any panel to read the same period in every panel.
 */
export function SmallMultiples<T extends object = Row>(props: Omit<SmallMultiplesProps<T>, "y"> & { value: string; y?: string }): ReactElement;
export function SmallMultiples<T extends object = Row>(props: SmallMultiplesProps<T>): ReactElement;
export function SmallMultiples({
  data,
  facet,
  x,
  value,
  y: legacyY,
  kind = "line",
  format: formatIn,
  sharedScale = true,
  minPanelWidth = 180,
  panelHeight = 90,
  highlight,
  order = "data",
  ...frame
}: Omit<SmallMultiplesProps, "y"> & { y?: string }) {
  const y = value ?? legacyY ?? "";
  const format = useFormat(formatIn);
  const { panels, issues, xsAll } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { panels: [] as Panel[], issues: [{ level: "error", message: "No data to display." }] as Issue[], xsAll: [] as string[] };
    const map = new Map<string, Map<string, { value: number | null; row: Row }>>();
    const xsAll: string[] = [];
    let invalid = 0;
    let missing = 0;
    for (const row of data) {
      const f = String(row?.[facet] ?? "");
      const xv = String(row?.[x] ?? "");
      const r = readNum(row?.[y]);
      if (r.state === "invalid") invalid++;
      if (r.state === "missing") missing++;
      if (!map.has(f)) map.set(f, new Map());
      map.get(f)!.set(xv, { value: r.value, row });
      if (!xsAll.includes(xv)) xsAll.push(xv);
    }
    if (invalid) issues.push({ level: "error", message: `${plural(invalid, "value")} in "${y}" are not numbers.` });
    if (missing) issues.push({ level: "note", ...localizedIssue(
      `${plural(missing, "missing value")} shown as gaps.`,
      `Valeurs manquantes : ${missing}. La courbe est interrompue.`,
      `Fehlende Werte: ${missing}. Die Linie ist dort unterbrochen.`,
    ) });
    let panels: Panel[] = [...map.entries()].map(([name, m]) => ({ name, xs: xsAll, ys: xsAll.map((xv) => m.get(xv)?.value ?? null), rows: xsAll.map((xv) => m.get(xv)?.row) }));
    if (order !== "data") {
      const last = (p: Panel) => [...p.ys].reverse().find((v) => v !== null) ?? -Infinity;
      panels = panels.sort((a, b) => (order === "last-desc" ? last(b) - last(a) : last(a) - last(b)));
    }
    if (!sharedScale) issues.push({ level: "note", ...localizedIssue(
      "Each panel has its own y scale; compare shapes, not levels.",
      "Chaque panneau a sa propre échelle verticale. Comparez les formes plutôt que les niveaux.",
      "Jedes Feld hat eine eigene Y-Skala. Vergleichen Sie die Formen statt der Niveaus.",
    ) });
    return { panels, issues, xsAll };
  }, [data, facet, x, y, order, sharedScale]);

  const table = {
    columns: [{ key: "__x", label: x }, ...panels.map((p) => ({ key: p.name, label: p.name, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) }))],
    rows: xsAll.map((xv, i) => ({ __x: xv, ...Object.fromEntries(panels.map((p) => [p.name, p.ys[i]])) })),
  };
  const summary = `Small multiples: ${panels.length} panels of ${y} by ${x}${sharedScale ? " on a shared scale" : ""}.`;

  return (
    <ChartFrame issueFormat={format} {...frame} height={0} issues={issues} table={table} summary={summary}>
      {({ width }) => <Grid {...{ width, panels, kind, format, sharedScale, minPanelWidth, panelHeight, highlight }} />}
    </ChartFrame>
  );
}

function Grid(p: {
  width: number;
  panels: Panel[];
  kind: "line" | "area" | "bar";
  format?: FormatInput;
  sharedScale: boolean;
  minPanelWidth: number;
  panelHeight: number;
  highlight?: string[];
}) {
  const periods = p.panels[0]?.xs ?? [];
  const say = (v: number | null) => (v === null ? "no data" : formatValue(v, p.format, { context: "tooltip" }));
  const { active: hover, setActive: setHover, keyProps } = useActiveIndex(periods.length, {
    describe: (i) => {
      const row = { x: periods[i], ...Object.fromEntries(p.panels.map((pn) => [pn.name, pn.ys[i]])) };
      const source = p.panels.flatMap((panel) => panel.rows[i] ? [panel.rows[i]] : []);
      return source.length === 1 ? { label: periods[i], row: source[0], details: row } : { label: periods[i], row };
    },
    announce: (i) => `${periods[i]}: ${p.panels.map((pn) => `${pn.name} ${say(pn.ys[i])}`).join(", ")}`,
  });
  const gap = 20;
  const cols = Math.max(1, Math.min(p.panels.length, Math.floor((p.width + gap) / (p.minPanelWidth + gap))));
  const pw = (p.width - gap * (cols - 1)) / cols;
  const all = p.panels.flatMap((pn) => pn.ys.filter((v): v is number => v !== null));
  const shared = valueDomain(all, { includeZero: p.kind !== "line" || Math.min(...all) >= 0, ticks: 2 });
  const hl = p.highlight ? new Set(p.highlight) : null;
  return (
    <div
      data-clui-plot="" role="group" aria-roledescription="chart" aria-label="Small multiples. Use arrow keys to read every panel at one position."
      {...keyProps}
      style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: `18px ${gap}px` }}
    >
      {p.panels.map((pn) => {
        const vals = pn.ys.filter((v): v is number => v !== null);
        const dom = p.sharedScale ? shared : valueDomain(vals, { includeZero: p.kind !== "line", ticks: 2 });
        const fmt = tickFormatter(p.format, dom.ticks);
        const top = 4;
        const bottom = p.panelHeight - 16;
        const left = 0;
        const right = pw;
        const sy = linearScale(dom.domain, [bottom, top]);
        const n = pn.xs.length;
        const ps = pointScale(n, [left + 2, right - 2]);
        const band = bandScale(n, [left, right], { paddingInner: 0.25, paddingOuter: 0.05 });
        const cx = (i: number) => (p.kind === "bar" ? band(i) + band.bandwidth / 2 : ps(i));
        const c = hl && !hl.has(pn.name) ? tokens.context : tokens.series(0);
        const pts: MaybePoint[] = pn.ys.map((v, i) => (v === null ? null : [cx(i), sy(v)]));
        const last = [...pn.ys].reverse().find((v) => v !== null);
        const top2 = dom.ticks[dom.ticks.length - 1];
        return (
          <div key={pn.name} style={{ position: "relative", minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, marginBottom: 4 }}>
              <span style={{ fontWeight: 600, color: "var(--clui-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={pn.name}>
                {truncate(pn.name, pw - 70, 12)}
              </span>
              <span style={{ color: "var(--clui-ink-2)", fontVariantNumeric: "tabular-nums" }}>{formatValue(hover !== null ? pn.ys[hover] : last, p.format)}</span>
            </div>
            <svg width={pw} height={p.panelHeight} aria-hidden onPointerMove={(e) => setHover(p.kind === "bar" ? band.indexAt(localPoint(e).x) : ps.indexAt(localPoint(e).x))} onPointerLeave={() => setHover(null)}>
              <line x1={left} x2={right} y1={sy(top2) + 0.5} y2={sy(top2) + 0.5} style={{ stroke: "var(--clui-grid)" }} />
              <text x={right} y={sy(top2) - 3} textAnchor="end" className="clui-tick" style={{ fontSize: 10 }}>
                {fmt(top2)}
              </text>
              <line x1={left} x2={right} y1={sy(Math.max(dom.domain[0], Math.min(0, dom.domain[1]))) + 0.5} y2={sy(Math.max(dom.domain[0], Math.min(0, dom.domain[1]))) + 0.5} style={{ stroke: "var(--clui-axis)" }} />
              {p.kind === "bar"
                ? pn.ys.map((v, i) =>
                    v === null ? null : (
                      <path key={i} d={barPath(band(i), sy(Math.max(0, v)), band.bandwidth, Math.abs(sy(v) - sy(0)), 2, v >= 0 ? "up" : "down")} style={{ fill: c, opacity: hover !== null && hover !== i ? 0.45 : 1 }} />
                    ),
                  )
                : (
                  <>
                    {p.kind === "area" && <path d={areaPath(pts, sy(Math.max(dom.domain[0], 0)))} style={{ fill: c, opacity: 0.12 }} />}
                    <path d={linePath(pts)} fill="none" style={{ stroke: c }} strokeWidth={1.75} strokeLinejoin="round" />
                  </>
                )}
              {hover !== null && pn.ys[hover] !== null && p.kind !== "bar" && <circle cx={cx(hover)} cy={sy(pn.ys[hover]!)} r={3.5} style={{ fill: c, stroke: "var(--clui-surface)" }} strokeWidth={1.5} />}
              {hover !== null && <line x1={cx(hover)} x2={cx(hover)} y1={top} y2={bottom} style={{ stroke: "var(--clui-axis)" }} />}
              {hover !== null ? (
                <text x={Math.max(16, Math.min(right - 16, cx(hover)))} y={p.panelHeight - 2} textAnchor="middle" className="clui-tick" style={{ fontSize: 10, fill: "var(--clui-ink)" }}>
                  {pn.xs[hover]}
                </text>
              ) : (
                <>
                  <text x={0} y={p.panelHeight - 2} className="clui-tick" style={{ fontSize: 10 }}>
                    {pn.xs[0]}
                  </text>
                  <text x={right} y={p.panelHeight - 2} textAnchor="end" className="clui-tick" style={{ fontSize: 10 }}>
                    {pn.xs[n - 1]}
                  </text>
                </>
              )}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
