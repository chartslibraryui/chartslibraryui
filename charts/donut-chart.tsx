"use client";
// donut-chart.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactElement } from "react";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatShare, formatValue, labelFormatter, type FormatInput } from "./core/format";
import { useFormat, useLocale } from "./core/provider";
import { ChartFrame, ChartTooltip, KeySwatch, useActiveIndex, type FrameProps } from "./core/frame";
import { useDrilldown, type Drilldown } from "./core/drilldown";
import { arcPath } from "./core/path";
import { useWords } from "./core/words";
import { plural, agree } from "./core/text";

export interface DonutChartProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the original row for a slice. A combined Other slice has no single row. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the slice name. */
  label: string;
  /** Key of the slice value. Must be zero or positive. */
  value: string;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Fold the smallest slices into "Other" beyond this many. Default 6. The fold is stated in a note. */
  maxSlices?: number;
  /** Text in the centre. Default: the total. Pass null to hide. */
  centerLabel?: string | null;
  /** Small caption under the centre value. */
  centerCaption?: string;
  /** Inner radius as a share of the outer radius. 0 draws a pie. Default 0.62. */
  innerRadius?: number;
  /** Slice names to emphasise; others are grey. */
  highlight?: string | string[];
  /** Name for the folded slice. */
  otherLabel?: string;
}

// Keep MCP's first declaration stable.
export interface DonutChartProps<T extends object = Row> {
  /** Return the rows behind a slice to make it drillable and allow an Other slice to unfold. */
  drilldown?: Drilldown<T>;
}

interface Slice {
  row?: Row;
  members?: Row[];
  name: string;
  value: number;
  share: number;
  /** Share rounded to a whole percent so the labels add up to 100%. */
  pct?: number;
  color: string;
  folded?: number;
}

/**
 * One whole in at most six parts, with the total in the middle. Slices keep their data order (sort your data if
 * you want them ranked). Negative values are rejected because a share can't be negative.
 */
export function DonutChart<T extends object = Row>(props: DonutChartProps<T>): ReactElement;
export function DonutChart({
  data: rootRows,
  drilldown,
  label,
  value,
  format: formatIn,
  maxSlices = 6,
  centerLabel,
  centerCaption,
  innerRadius = 0.62,
  highlight,
  otherLabel: otherLabelProp,
  height = 240,
  ...frame
}: DonutChartProps) {
  const format = useFormat(formatIn);
  const locale = useLocale(format);
  const L = useWords(frame.words);
  const otherLabel = otherLabelProp ?? L.other;
  const drill = useDrilldown(rootRows, drilldown, L.all);
  const data = drilldown ? drill.data : rootRows;
  const limit = drill.level?.unfolded ? Infinity : maxSlices;
  const { slices, issues, total } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || data.length === 0)
      return { slices: [] as Slice[], issues: [{ level: "error", message: "No data to display." }] as Issue[], total: 0 };
    const items: { name: string; value: number; row: Row }[] = [];
    let missing = 0;
    const negatives: string[] = [];
    const invalid: string[] = [];
    for (const row of data) {
      const name = String(row?.[label] ?? "");
      const r = readNum(row?.[value]);
      if (r.state === "missing") missing++;
      else if (r.state === "invalid") invalid.push(name);
      else if (r.value! < 0) negatives.push(name);
      else items.push({ row, name, value: r.value! });
    }
    if (invalid.length)
      issues.push({ level: "error", message: `Non-numeric values for: ${invalid.slice(0, 3).join(", ")}.` });
    if (negatives.length)
      issues.push({
        level: "error",
        message: `Negative values can't be shown as shares of a whole (${negatives.slice(0, 3).join(", ")}). Use a bar chart.`,
      });
    if (missing) issues.push({ level: "warning", ...localizedIssue(
      `${plural(missing, "slice")} with no value ${agree(missing, "are")} left out.`,
      `Parts sans valeur ignorées : ${missing}.`,
      `Anteile ohne Wert wurden ausgelassen. Anzahl: ${missing}.`,
    ) });
    const total = items.reduce((a, b) => a + b.value, 0);
    if (!issues.some((i) => i.level === "error") && total === 0)
      issues.push({ level: "error", message: "All values are zero, so there is no whole to divide." });
    const zeros = items.filter((d) => d.value === 0).length;
    if (zeros) issues.push({ level: "note", ...localizedIssue(
      `${plural(zeros, "slice")} ${agree(zeros, "are")} zero and draw nothing.`,
      `Parts de valeur zéro non dessinées : ${zeros}.`,
      `Anteile mit Wert null werden nicht gezeichnet. Anzahl: ${zeros}.`,
    ) });

    const repeated = [...new Set(items.map((d) => d.name).filter((name, i, all) => all.indexOf(name) !== i))];
    if (repeated.length) issues.push({ level: "warning", ...localizedIssue(
      `The same name appears more than once: ${repeated.slice(0, 3).join(", ")}. Add the rows up first if they belong together.`,
      `Le même nom apparaît plusieurs fois : ${repeated.slice(0, 3).join(", ")}. Additionnez d’abord ces lignes si elles vont ensemble.`,
      `Derselbe Name kommt mehrfach vor: ${repeated.slice(0, 3).join(", ")}. Zählen Sie zusammengehörige Zeilen vorher zusammen.`,
    ) });

    let kept = items;
    let folded: { name: string; value: number; members?: Row[] } | null = null;
    if (items.length > limit) {
      const ranked = [...items].sort((a, b) => b.value - a.value);
      const keep = new Set(ranked.slice(0, Math.max(0, limit - 1)));
      kept = items.filter((d) => keep.has(d));
      const rest = items.filter((d) => !keep.has(d));
      folded = { name: otherLabel, value: rest.reduce((a, b) => a + b.value, 0), members: drilldown ? rest.map((item) => item.row) : undefined };
      issues.push({
        level: "note",
        ...localizedIssue(
          `${rest.length} smallest slices are combined into "${otherLabel}" (${formatShare(folded.value / (total || 1), 0, locale)}).`,
          `Les ${rest.length} plus petites parts sont regroupées dans « ${otherLabel} » (${formatShare(folded.value / (total || 1), 0, locale)}).`,
          `Die ${rest.length} kleinsten Anteile sind in „${otherLabel}“ zusammengefasst (${formatShare(folded.value / (total || 1), 0, locale)}).`,
        ),
      });
    }
    const hl = highlight === undefined ? null : new Set(Array.isArray(highlight) ? highlight : [highlight]);
    let slot = 0;
    const slices: Slice[] = kept.map((d) => ({
      ...d,
      share: total ? d.value / total : 0,
      color: hl && !hl.has(d.name) ? tokens.context : tokens.series(slot++),
    }));
    if (folded)
      slices.push({
        ...folded,
        share: total ? folded.value / total : 0,
        color: tokens.contextSoft,
        folded: items.length - kept.length,
      });
    // Whole-percent labels by largest remainder, so the shown shares add up to 100% (not 33% + 33% + 33%).
    const raw = slices.map((s) => s.share * 100);
    const pct = raw.map(Math.floor);
    let left = total ? 100 - pct.reduce((a, b) => a + b, 0) : 0;
    raw
      .map((v, i) => ({ i, rem: v - Math.floor(v) }))
      .sort((a, b) => b.rem - a.rem)
      .forEach(({ i }) => {
        if (left > 0) {
          pct[i]++;
          left--;
        }
      });
    slices.forEach((s, i) => (s.pct = pct[i] / 100));
    return { slices, issues, total };
  }, [data, label, value, limit, highlight, otherLabel, locale, drilldown]);

  const table = {
    columns: [
      { key: "name", label },
      { key: "value", label: value, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) },
      { key: "share", label: L.share, align: "right" as const, format: (v: unknown) => formatShare(v as number, 1, locale) },
    ],
    rows: slices.map((s) => ({ name: s.name, value: s.value, share: s.share })),
  };
  const summary = `${innerRadius > 0 ? "Donut" : "Pie"} chart of ${slices.length} parts totalling ${formatValue(
    total,
    format,
  )}. ${slices
    .slice(0, 6)
    .map((s) => `${s.name} ${formatShare(s.pct ?? s.share, 0, locale)}`)
    .join(", ")}.`;

  const branches = drilldown ? slices.map((slice) => slice.members
    ? { label: slice.name, data: slice.members, unfolded: true }
    : slice.row ? drill.resolve(slice.row, slice.name) : undefined) : undefined;

  return (
    <ChartFrame issueFormat={format} {...frame} height={height} issues={issues} table={table} summary={summary}
      crumbs={drill.crumbs} drillBack={drill.depth ? drill.back : undefined}
      onSelect={branches ? (e) => {
        frame.onSelect?.(e);
        const branch = branches[e.index];
        if (branch) drill.open(branch);
      } : frame.onSelect}
    >
      {({ width }) => (
        <DonutPlot
          width={width}
          height={height}
          slices={slices}
          total={total}
          format={format}
          inner={innerRadius}
          centerLabel={centerLabel}
          centerCaption={centerCaption}
          canSelect={branches ? (i) => !!branches[i] : undefined}
          back={drill.depth ? drill.back : undefined}
        />
      )}
    </ChartFrame>
  );
}

function DonutPlot({
  width,
  height,
  slices,
  total,
  format,
  inner,
  centerLabel,
  centerCaption,
  canSelect,
  back,
}: {
  width: number;
  height: number;
  slices: Slice[];
  total: number;
  format?: FormatInput;
  inner: number;
  centerLabel?: string | null;
  centerCaption?: string;
  canSelect?: (i: number) => boolean;
  back?: () => boolean;
}) {
  const locale = useLocale(format);
  const L = useWords();
  const { active, setActive, selectIndex, keyProps } = useActiveIndex(slices.length, {
    pointKeys: canSelect ? slices.map((s) => s.row ?? s.members) : undefined,
    describe: (i) => ({ label: slices[i].name, row: slices[i].row }),
    canSelect,
    onEscape: back,
  });
  const click = (i: number) => {
    selectIndex(i);
    setActive(null);
  };
  const stacked = width < 440;
  const size = stacked ? Math.min(width, height) : Math.min(height, width * 0.45);
  const outer = size / 2 - 4;
  const ir = outer * Math.max(0, Math.min(0.9, inner));
  const cx = stacked ? width / 2 : size / 2;
  const cy = size / 2;
  const gap = slices.length > 1 ? 0.012 : 0; // surface gap between slices, in radians at the outer edge

  const arcs: (Slice & { a0: number; a1: number; mid: number })[] = [];
  for (let i = 0, angle = 0; i < slices.length; i++) {
    const sl = slices[i];
    const sweep = sl.share * Math.PI * 2;
    const pad = sweep > gap * 2 ? gap / 2 : 0;
    arcs.push({ ...sl, a0: angle + pad, a1: angle + sweep - pad, mid: angle + sweep / 2 });
    angle += sweep;
  }

  const center = centerLabel === undefined ? formatValue(total, format) : centerLabel;

  return (
    <div style={{ display: "flex", flexDirection: stacked ? "column" : "row", gap: stacked ? 12 : 28, alignItems: stacked ? "stretch" : "center" }}>
      <div style={{ position: "relative", width: stacked ? width : size, height: size, flexShrink: 0 }}>
        <svg width={stacked ? width : size} height={size} role="group" aria-roledescription="chart" aria-label="Use arrow keys to read each part." {...keyProps}
          onClick={canSelect ? undefined : keyProps.onClick}
          data-selectable={canSelect ? undefined : keyProps["data-selectable"]}
        >
          {arcs.map((a, i) => (
            <path
              key={a.name + i}
              d={arcPath(cx, cy, ir, active === i ? outer + 3 : outer, a.a0, a.a1)}
              style={{ fill: a.color }}
              className={`clui-mark${active !== null && active !== i ? " clui-dim" : ""}`}
              data-clui-drillable={canSelect?.(i) ? "" : undefined}
              onClick={canSelect?.(i) ? () => click(i) : undefined}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
            />
          ))}
          {ir > 24 && center !== null && (
            <g aria-hidden>
              <text x={cx} y={cy} dy={centerCaption ? "-0.1em" : "0.35em"} textAnchor="middle" className="clui-label-strong" style={{ fontSize: Math.min(22, ir / 2.6) }}>
                {center}
              </text>
              {centerCaption && (
                <text x={cx} y={cy} dy="1.4em" textAnchor="middle" className="clui-annot">
                  {centerCaption}
                </text>
              )}
            </g>
          )}
        </svg>
        {active !== null && arcs[active] && (
          <ChartTooltip row={arcs[active].row}
            x={cx + Math.sin(arcs[active].mid) * outer * 0.8}
            y={cy - Math.cos(arcs[active].mid) * outer * 0.8}
            width={stacked ? width : size * 2}
            height={size}
            data={{
              title: arcs[active].name,
              rows: [
                { label: L.value, value: formatValue(arcs[active].value, format, { context: "tooltip" }) },
                { label: L.share, value: formatShare(arcs[active].share, 1, locale) },
              ],
              footer: arcs[active].folded ? `${arcs[active].folded} smaller parts combined` : undefined,
            }}
          />
        )}
      </div>
      <ul className="clui-legend" style={{ flexDirection: "column", gap: 6, margin: 0, flex: 1, minWidth: 0 }} aria-hidden>
        {arcs.map((a, i, all) => (
          <li
            key={a.name + i}
            style={{ display: "grid", gridTemplateColumns: "auto 1fr auto auto", gap: 8, alignItems: "center", opacity: active !== null && active !== i ? 0.5 : 1 }}
            data-clui-drillable={canSelect?.(i) ? "" : undefined}
            onClick={canSelect?.(i) ? () => click(i) : undefined}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
          >
            <KeySwatch color={a.color} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--clui-ink)" }} title={a.name}>
              {a.name}
            </span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{labelFormatter(format, all.map((x) => x.value))(a.value)}</span>
            <span style={{ fontVariantNumeric: "tabular-nums", minWidth: 36, textAlign: "right", color: "var(--clui-ink)" }}>{formatShare(a.pct ?? a.share, 0, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
