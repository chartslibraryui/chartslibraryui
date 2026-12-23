"use client";
// box-plot.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type PointerEvent, type ReactElement } from "react";
import { AXIS_FONT, XGrid } from "./core/axis";
import { color as tokens } from "./core/color";
import { localizedIssue, quantile, readNum, type Issue, type Row } from "./core/data";
import { formatValue, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, type FrameProps } from "./core/frame";
import { bandScale, linearScale, valueDomain } from "./core/scale";
import { textWidth, truncate, plural, agree } from "./core/text";
import { useWords } from "./core/words";

export interface BoxPlotProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the group index and label. A box summarizes a group and has no single row. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Raw observations in long format. */
  data: T[];
  /** Key of the group (one box per group) in each row. */
  group: string;
  /** Key of the numeric observation in each row. */
  value: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Whisker reach in IQRs. Default 1.5 (Tukey). Points beyond are drawn as outliers, never hidden. */
  whisker?: number;
  /** Show every observation as faint dots behind the box. Default false. */
  points?: boolean;
  /** Include zero on the value axis. */
  zero?: boolean;
}

interface Stats {
  name: string;
  n: number;
  q1: number;
  med: number;
  q3: number;
  lo: number;
  hi: number;
  outliers: number[];
  values: number[];
}

export function boxStats(name: string, values: number[], whisker = 1.5): Stats {
  const s = [...values].sort((a, b) => a - b);
  const q1 = quantile(s, 0.25);
  const med = quantile(s, 0.5);
  const q3 = quantile(s, 0.75);
  const iqr = q3 - q1;
  const loF = q1 - whisker * iqr;
  const hiF = q3 + whisker * iqr;
  const inside = s.filter((v) => v >= loF && v <= hiF);
  return { name, n: s.length, q1, med, q3, lo: inside[0] ?? q1, hi: inside[inside.length - 1] ?? q3, outliers: s.filter((v) => v < loF || v > hiF), values: s };
}

/**
 * Spread and centre across groups: median, quartiles, whiskers and every outlier. Prints n per group, because a
 * box drawn from five points looks as confident as one drawn from five thousand.
 */
export function BoxPlot<T extends object = Row>(props: BoxPlotProps<T>): ReactElement;
export function BoxPlot({ data, group, value, format: formatIn, whisker = 1.5, points = false, zero = false, height: hProp, ...frame }: BoxPlotProps) {
  const format = useFormat(formatIn);
  const L = useWords(frame.words);
  const { stats, issues } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { stats: [] as Stats[], issues: [{ level: "error", message: "No data to display." }] as Issue[] };
    const map = new Map<string, number[]>();
    let invalid = 0;
    let missing = 0;
    for (const r of data) {
      const n = readNum(r?.[value]);
      if (n.state === "invalid") invalid++;
      else if (n.value === null) missing++;
      else {
        const g = String(r?.[group] ?? "");
        if (!map.has(g)) map.set(g, []);
        map.get(g)!.push(n.value);
      }
    }
    if (invalid) issues.push({ level: "error", message: `${plural(invalid, "value")} ${agree(invalid, "are")} not numbers.` });
    if (missing) issues.push({ level: "note", ...localizedIssue(
      `${plural(missing, "missing value")} ${agree(missing, "are")} not counted.`,
      `Valeurs manquantes exclues : ${missing}.`,
      `Fehlende Werte ausgeschlossen: ${missing}.`,
    ) });
    const stats = [...map.entries()].map(([g, v]) => boxStats(g, v, whisker));
    const small = stats.filter((s) => s.n < 5);
    if (small.length) issues.push({ level: "warning", ...localizedIssue(
      `${small.map((s) => s.name).join(", ")} ha${small.length === 1 ? "s" : "ve"} fewer than 5 values; show the points instead of a box.`,
      `Moins de cinq valeurs pour ${small.map((s) => s.name).join(", ")}. Les points remplacent la boîte.`,
      `Weniger als fünf Werte für ${small.map((s) => s.name).join(", ")}. Statt einer Box erscheinen die Punkte.`,
    ) });
    return { stats, issues };
  }, [data, group, value, whisker]);
  const height = hProp ?? Math.max(140, stats.length * 52 + 30);
  const f = (v: unknown) => formatValue(v as number, format, { context: "table" });
  const table = {
    columns: [
      { key: "name", label: group },
      { key: "n", label: "n", align: "right" as const },
      { key: "lo", label: "Lower whisker", align: "right" as const, format: f },
      { key: "q1", label: "Q1", align: "right" as const, format: f },
      { key: "med", label: L.median, align: "right" as const, format: f },
      { key: "q3", label: "Q3", align: "right" as const, format: f },
      { key: "hi", label: "Upper whisker", align: "right" as const, format: f },
      { key: "o", label: "Outliers", align: "right" as const },
    ],
    rows: stats.map((s) => ({ ...s, o: s.outliers.length })),
  };
  const summary = `Box plot of ${stats.length} groups. ${stats.map((s) => `${s.name}: median ${formatValue(s.med, format)}, middle half ${formatValue(s.q1, format)} to ${formatValue(s.q3, format)}, n = ${s.n}`).join("; ")}.`;
  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary}>
      {({ width }) => <BoxInner {...{ width, height, stats, format, points, zero }} />}
    </ChartFrame>
  );
}

function BoxInner({ width, height, stats, format, points, zero }: { width: number; height: number; stats: Stats[]; format?: FormatInput; points: boolean; zero: boolean }) {
  const L = useWords();
  const { active, setActive, keyProps } = useActiveIndex(stats.length, { describe: (i) => ({ label: String(stats[i].name) }) });
  const labelW = Math.min(Math.max(...stats.map((s) => textWidth(`${s.name}`, AXIS_FONT)), 30) + 14, width * 0.3);
  const left = labelW;
  const right = width - 14;
  const top = 6;
  const bottom = height - 22;
  const { domain, ticks } = valueDomain(stats.flatMap((s) => [s.values[0], s.values[s.values.length - 1]]), { includeZero: zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
  const ft = tickFormatter(format, ticks);
  const sx = linearScale(domain, [left, right]);
  const band = bandScale(stats.length, [top, bottom], { paddingInner: 0.4, paddingOuter: 0.15 });
  const bh = Math.min(22, band.bandwidth);
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).y + top));
  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Box plot. Use arrow keys to read groups." {...keyProps}>
        <XGrid ticks={ticks} x={sx} y0={top} y1={bottom} format={ft} labelY={bottom + 16} />
        {stats.map((s, i) => {
          const cy = band(i) + band.bandwidth / 2;
          return (
            <g key={s.name} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`}>
              <text x={labelW - 10} y={cy - 5} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
                {truncate(s.name, labelW - 14, AXIS_FONT)}
              </text>
              <text x={labelW - 10} y={cy + 9} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fontSize: 10 }}>
                n = {s.n}
              </text>
              {points && s.values.map((v, k) => <circle key={k} cx={sx(v)} cy={cy + ((((k * 2654435761) >>> 0) % 100) / 100 - 0.5) * bh * 1.4} r={2} style={{ fill: tokens.series(0), opacity: 0.25 }} />)}
              <line x1={sx(s.lo)} x2={sx(s.q1)} y1={cy} y2={cy} style={{ stroke: "var(--clui-ink-2)" }} strokeWidth={1.5} />
              <line x1={sx(s.q3)} x2={sx(s.hi)} y1={cy} y2={cy} style={{ stroke: "var(--clui-ink-2)" }} strokeWidth={1.5} />
              <line x1={sx(s.lo)} x2={sx(s.lo)} y1={cy - bh / 4} y2={cy + bh / 4} style={{ stroke: "var(--clui-ink-2)" }} strokeWidth={1.5} />
              <line x1={sx(s.hi)} x2={sx(s.hi)} y1={cy - bh / 4} y2={cy + bh / 4} style={{ stroke: "var(--clui-ink-2)" }} strokeWidth={1.5} />
              <rect x={sx(s.q1)} y={cy - bh / 2} width={Math.max(1, sx(s.q3) - sx(s.q1))} height={bh} rx={3} style={{ fill: tokens.series(0), fillOpacity: 0.22, stroke: tokens.series(0) }} strokeWidth={1.5} />
              <line x1={sx(s.med)} x2={sx(s.med)} y1={cy - bh / 2} y2={cy + bh / 2} style={{ stroke: "var(--clui-ink)" }} strokeWidth={2.5} />
              {s.outliers.map((o, k) => (
                <circle key={k} cx={sx(o)} cy={cy} r={3} style={{ fill: "var(--clui-surface)", stroke: "var(--clui-ink-2)" }} strokeWidth={1.5} />
              ))}
            </g>
          );
        })}
        <rect x={0} y={top} width={width} height={Math.max(0, bottom - top)} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setActive(null)} />
      </svg>
      {active !== null && stats[active] && (
        <ChartTooltip
          x={sx(stats[active].q3)}
          y={band(active) + band.bandwidth / 2}
          width={width}
          height={height}
          data={{
            title: `${stats[active].name} (n = ${stats[active].n})`,
            rows: [
              { label: "Upper whisker", value: formatValue(stats[active].hi, format, { context: "tooltip" }) },
              { label: "Q3", value: formatValue(stats[active].q3, format, { context: "tooltip" }) },
              { label: L.median, value: formatValue(stats[active].med, format, { context: "tooltip" }), strong: true },
              { label: "Q1", value: formatValue(stats[active].q1, format, { context: "tooltip" }) },
              { label: "Lower whisker", value: formatValue(stats[active].lo, format, { context: "tooltip" }) },
              { label: "Outliers", value: String(stats[active].outliers.length) },
            ],
          }}
        />
      )}
    </>
  );
}
