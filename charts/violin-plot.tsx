"use client";
// violin-plot.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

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

export interface ViolinPlotProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the group index and label. The density summarizes many rows and has no single row. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Raw observations in long format, one row per observation. */
  data: T[];
  /** Key of the group (one violin per group) in each row. */
  group: string;
  /** Key of the numeric observation in each row. */
  value: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Draw the median and the middle half (Q1 to Q3) inside each violin. Default true. */
  box?: boolean;
  /** Show every observation as faint dots on the violin. Default false. */
  points?: boolean;
  /** Include zero on the value axis. */
  zero?: boolean;
}

interface Group {
  name: string;
  n: number;
  min: number;
  q1: number;
  med: number;
  q3: number;
  max: number;
  values: number[];
  /** [value, density 0..1 relative to this group's peak], empty when too few values for a shape */
  curve: [number, number][];
}

const SAMPLES = 64;
/** Fewer values than this and the group is drawn as points: a density from a handful of values is invented. */
const MIN_FOR_SHAPE = 8;

/** Gaussian kernel density with Silverman's rule-of-thumb bandwidth, cut at the data range. */
function density(sorted: number[]): [number, number][] {
  const n = sorted.length;
  const lo = sorted[0];
  const hi = sorted[n - 1];
  if (hi <= lo) return [];
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  const spread = Math.min(sd || Infinity, iqr / 1.34 || Infinity);
  const h = 0.9 * (Number.isFinite(spread) && spread > 0 ? spread : (hi - lo) / 4) * n ** -0.2;
  const out: [number, number][] = [];
  let peak = 0;
  for (let k = 0; k <= SAMPLES; k++) {
    const x = lo + ((hi - lo) * k) / SAMPLES;
    let d = 0;
    for (const v of sorted) d += Math.exp(-0.5 * ((x - v) / h) ** 2);
    out.push([x, d]);
    if (d > peak) peak = d;
  }
  return peak > 0 ? out.map(([x, d]) => [x, d / peak] as [number, number]) : [];
}

/**
 * The shape of a distribution across groups: each violin is a smoothed density of the values, mirrored, with the
 * median and middle half inside. Shows what a box plot hides, such as two peaks. Groups with too few values are
 * drawn as points instead of an invented shape.
 */
export function ViolinPlot<T extends object = Row>(props: ViolinPlotProps<T>): ReactElement;
export function ViolinPlot({ data, group, value, format: formatIn, box = true, points = false, zero = false, height: hProp, ...frame }: ViolinPlotProps) {
  const format = useFormat(formatIn);
  const L = useWords(frame.words);
  const { groups, issues } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length) return { groups: [] as Group[], issues: [{ level: "error", message: "No data to display." }] as Issue[] };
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
    const groups: Group[] = [...map.entries()].map(([name, vals]) => {
      const s = [...vals].sort((a, b) => a - b);
      return {
        name,
        n: s.length,
        min: s[0],
        q1: quantile(s, 0.25),
        med: quantile(s, 0.5),
        q3: quantile(s, 0.75),
        max: s[s.length - 1],
        values: s,
        curve: s.length >= MIN_FOR_SHAPE ? density(s) : [],
      };
    });
    const small = groups.filter((g) => g.n < MIN_FOR_SHAPE);
    if (small.length)
      issues.push({
        level: "note",
        ...localizedIssue(
          `${small.map((g) => g.name).join(", ")} ha${small.length === 1 ? "s" : "ve"} fewer than ${MIN_FOR_SHAPE} values, so ${small.length === 1 ? "it is" : "they are"} drawn as points, not a shape.`,
          `Moins de ${MIN_FOR_SHAPE} valeurs pour ${small.map((g) => g.name).join(", ")}. Les points remplacent la forme.`,
          `Weniger als ${MIN_FOR_SHAPE} Werte für ${small.map((g) => g.name).join(", ")}. Statt einer Form erscheinen Punkte.`,
        ),
      });
    const same = groups.filter((g) => g.n >= MIN_FOR_SHAPE && g.min === g.max);
    if (same.length) issues.push({ level: "note", ...localizedIssue(
      `Every value is the same in ${same.map((g) => g.name).join(", ")}, so there is no shape to draw.`,
      `Toutes les valeurs sont identiques dans ${same.map((g) => g.name).join(", ")}. Il n’y a pas de forme à tracer.`,
      `In ${same.map((g) => g.name).join(", ")} sind alle Werte gleich. Es gibt keine Form zum Zeichnen.`,
    ) });
    if (groups.length && !invalid) issues.push({ level: "note", ...localizedIssue(
      "Each violin is scaled to its own peak: compare shapes, not widths.",
      "Chaque violon est mis à l’échelle de son propre maximum. Comparez les formes plutôt que les largeurs.",
      "Jede Violine wird auf ihr eigenes Maximum skaliert. Vergleichen Sie die Formen statt der Breiten.",
    ) });
    return { groups, issues };
  }, [data, group, value]);
  const height = hProp ?? Math.max(160, groups.length * 64 + 30);
  const f = (v: unknown) => formatValue(v as number, format, { context: "table" });
  const table = {
    columns: [
      { key: "name", label: group },
      { key: "n", label: "n", align: "right" as const },
      { key: "min", label: "Min", align: "right" as const, format: f },
      { key: "q1", label: "Q1", align: "right" as const, format: f },
      { key: "med", label: L.median, align: "right" as const, format: f },
      { key: "q3", label: "Q3", align: "right" as const, format: f },
      { key: "max", label: "Max", align: "right" as const, format: f },
    ],
    rows: groups.map(({ name, n, min, q1, med, q3, max }) => ({ name, n, min, q1, med, q3, max })),
  };
  const summary = `Violin plot of ${groups.length} groups. ${groups
    .map((g) => `${g.name}: median ${formatValue(g.med, format)}, middle half ${formatValue(g.q1, format)} to ${formatValue(g.q3, format)}, range ${formatValue(g.min, format)} to ${formatValue(g.max, format)}, n = ${g.n}`)
    .join("; ")}.`;
  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary}>
      {({ width }) => <Violins {...{ width, height, groups, format, box, points, zero }} />}
    </ChartFrame>
  );
}

function Violins({ width, height, groups, format, box, points, zero }: { width: number; height: number; groups: Group[]; format?: FormatInput; box: boolean; points: boolean; zero: boolean }) {
  const L = useWords();
  const { active, setActive, keyProps } = useActiveIndex(groups.length, { describe: (i) => ({ label: String(groups[i].name) }) });
  const labelW = Math.min(Math.max(...groups.map((g) => textWidth(`${g.name}`, AXIS_FONT)), 30) + 14, width * 0.3);
  const left = labelW;
  const right = width - 14;
  const top = 6;
  const bottom = height - 22;
  const { domain, ticks } = valueDomain(
    groups.flatMap((g) => [g.min, g.max]),
    { includeZero: zero, ticks: Math.max(3, Math.floor((right - left) / 90)) },
  );
  const ft = tickFormatter(format, ticks);
  const sx = linearScale(domain, [left, right]);
  const band = bandScale(groups.length, [top, bottom], { paddingInner: 0.18, paddingOuter: 0.08 });
  const half = Math.min(30, band.bandwidth / 2);
  const onMove = (e: PointerEvent<SVGRectElement>) => setActive(band.indexAt(localPoint(e).y + top));
  return (
    <>
      <svg width={width} height={height} role="group" aria-roledescription="chart" aria-label="Violin plot. Use arrow keys to read groups." {...keyProps}>
        <XGrid ticks={ticks} x={sx} y0={top} y1={bottom} format={ft} labelY={bottom + 16} />
        {groups.map((g, i) => {
          const cy = band(i) + band.bandwidth / 2;
          const shape = g.curve.length
            ? `M${g.curve.map(([v, d]) => `${sx(v).toFixed(1)},${(cy - d * half).toFixed(1)}`).join("L")}L${[...g.curve]
                .reverse()
                .map(([v, d]) => `${sx(v).toFixed(1)},${(cy + d * half).toFixed(1)}`)
                .join("L")}Z`
            : null;
          const showPoints = points || !shape;
          return (
            <g key={g.name} className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`}>
              <text x={labelW - 10} y={cy - 5} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fill: "var(--clui-ink)" }}>
                {truncate(g.name, labelW - 14, AXIS_FONT)}
              </text>
              <text x={labelW - 10} y={cy + 9} dy="0.32em" textAnchor="end" className="clui-tick" style={{ fontSize: 10 }}>
                n = {g.n}
              </text>
              {shape && <path d={shape} style={{ fill: tokens.series(0), fillOpacity: 0.22, stroke: tokens.series(0) }} strokeWidth={1.5} strokeLinejoin="round" />}
              {showPoints &&
                (g.min === g.max ? g.values.slice(0, 1) : g.values).map((v, k) => (
                  <circle
                    key={k}
                    cx={sx(v)}
                    cy={cy + ((((k * 2654435761) >>> 0) % 100) / 100 - 0.5) * (shape ? half * 0.6 : half * 0.8)}
                    r={shape ? 1.8 : 3}
                    style={{ fill: tokens.series(0), opacity: shape ? 0.35 : 0.85 }}
                  />
                ))}
              {box && g.n >= 2 && (
                <>
                  <line x1={sx(g.q1)} x2={sx(g.q3)} y1={cy} y2={cy} style={{ stroke: "var(--clui-ink)" }} strokeWidth={5} strokeLinecap="round" />
                  <circle cx={sx(g.med)} cy={cy} r={3.5} style={{ fill: "var(--clui-surface)", stroke: "var(--clui-ink)" }} strokeWidth={1.5} />
                </>
              )}
            </g>
          );
        })}
        <rect x={0} y={top} width={width} height={Math.max(0, bottom - top)} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setActive(null)} />
      </svg>
      {active !== null && groups[active] && (
        <ChartTooltip
          x={sx(groups[active].q3)}
          y={band(active) + band.bandwidth / 2}
          width={width}
          height={height}
          data={{
            title: `${groups[active].name} (n = ${groups[active].n})`,
            rows: [
              { label: "Max", value: formatValue(groups[active].max, format, { context: "tooltip" }) },
              { label: "Q3", value: formatValue(groups[active].q3, format, { context: "tooltip" }) },
              { label: L.median, value: formatValue(groups[active].med, format, { context: "tooltip" }), strong: true },
              { label: "Q1", value: formatValue(groups[active].q1, format, { context: "tooltip" }) },
              { label: "Min", value: formatValue(groups[active].min, format, { context: "tooltip" }) },
            ],
          }}
        />
      )}
    </>
  );
}
