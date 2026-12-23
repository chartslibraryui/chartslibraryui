"use client";
// waffle-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useMemo, type ReactElement } from "react";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatShare, formatValue, type FormatInput } from "./core/format";
import { useFormat, useLocale } from "./core/provider";
import { ChartFrame, ChartTooltip, useActiveIndex, useCustomTooltip, type FrameProps } from "./core/frame";
import { useWords } from "./core/words";

export interface WaffleChartProps<T extends object = Row> extends FrameProps<T> {
  /** Reports the original row for a category. The calculated remainder has no row. */
  onSelect?: FrameProps<T>["onSelect"];
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the category name in each row. */
  label: string;
  /** Key of the category value in each row. */
  value: string;
  /** The whole. Default: the sum of values. With a larger total, the remainder is drawn as empty squares. */
  total?: number;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Grid size per side. Default 10 (one square = 1%). */
  grid?: number;
  /** Name for the unfilled remainder when `total` exceeds the sum. */
  remainderLabel?: string;
}

/**
 * A countable part-to-whole: one square is one percent. Easier to read than a pie for a single rate ("64 in 100")
 * or two to four parts. Squares are allocated by largest remainder so they always add up to the grid.
 */
export function WaffleChart<T extends object = Row>(props: WaffleChartProps<T>): ReactElement;
export function WaffleChart({
  data,
  label,
  value,
  total: totalProp,
  format: formatIn,
  grid = 10,
  remainderLabel = "Remainder",
  height,
  ...frame
}: WaffleChartProps) {
  const format = useFormat(formatIn);
  const locale = useLocale(format);
  const L = useWords(frame.words);
  const cells = grid * grid;
  const { parts, issues } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length)
      return { parts: [] as { name: string; value: number; share: number; squares: number; color: string }[], issues: [{ level: "error", message: "No data to display." }] as Issue[] };
    const items: { name: string; value: number; row?: Row }[] = [];
    for (const row of data) {
      const r = readNum(row?.[value]);
      const name = String(row?.[label] ?? "");
      if (r.state === "invalid" || (r.value !== null && r.value < 0)) {
        issues.push({ level: "error", message: `"${name}" must be a number of zero or more.` });
      } else if (r.value === null) issues.push({ level: "warning", ...localizedIssue(
        `"${name}" has no value and is left out.`,
        `« ${name} » est ignoré faute de valeur.`,
        `„${name}“ wurde ausgelassen, da der Wert fehlt.`,
      ) });
      else items.push({ row, name, value: r.value });
    }
    const names = items.map((d) => d.name);
    const dup = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    if (dup.length) issues.push({ level: "warning", ...localizedIssue(
      `Duplicate names: ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Each is drawn as its own part; add them up first if that is not intended.`,
      `Noms en double : ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Chaque élément est tracé séparément. Additionnez-les au préalable si nécessaire.`,
      `Doppelte Namen: ${dup.slice(0, 3).map((n) => `"${n}"`).join(", ")}. Jeder Anteil wird einzeln gezeichnet. Addieren Sie sie bei Bedarf vorher.`,
    ) });
    const sum = items.reduce((a, b) => a + b.value, 0);
    const total = totalProp ?? sum;
    if (totalProp !== undefined && sum > totalProp + 1e-9)
      issues.push({ level: "error", message: `Parts add up to ${formatValue(sum, format)}, more than the total of ${formatValue(totalProp, format)}.` });
    if (total <= 0 && !issues.some((i) => i.level === "error")) issues.push({ level: "error", message: "The total is zero." });
    const withRest = [...items];
    if (total > sum) withRest.push({ name: remainderLabel, value: total - sum });
    // largest remainder allocation
    const raw = withRest.map((d) => (total ? (d.value / total) * cells : 0));
    const squares = raw.map(Math.floor);
    let left = cells - squares.reduce((a, b) => a + b, 0);
    raw
      .map((v, i) => ({ i, rem: v - Math.floor(v) }))
      .sort((a, b) => b.rem - a.rem)
      .forEach(({ i }) => {
        if (left > 0) {
          squares[i]++;
          left--;
        }
      });
    let slot = 0;
    const parts = withRest.map((d, i) => ({
      ...d,
      share: total ? d.value / total : 0,
      squares: squares[i],
      color: total > sum && i === withRest.length - 1 ? tokens.contextSoft : tokens.series(slot++),
    }));
    const tinyHidden = parts.filter((p) => p.value > 0 && p.squares === 0);
    if (tinyHidden.length)
      issues.push({ level: "note", ...localizedIssue(
        `${tinyHidden.map((p) => p.name).join(", ")} round to less than one square; see the table.`,
        `Moins d’un carré après arrondi pour ${tinyHidden.map((p) => p.name).join(", ")}. Consultez le tableau.`,
        `Nach der Rundung ergibt sich weniger als ein Feld für ${tinyHidden.map((p) => p.name).join(", ")}. Siehe Tabelle.`,
      ) });
    return { parts, issues };
  }, [data, label, value, totalProp, cells, remainderLabel, format]);

  const legend = parts.map((p, i) => ({ key: `${i}:${p.name}`, label: `${p.name} ${formatShare(p.share, 0, locale)}`, color: p.color }));
  const table = {
    columns: [
      { key: "name", label },
      { key: "value", label: value, align: "right" as const, format: (v: unknown) => formatValue(v as number, format, { context: "table" }) },
      { key: "share", label: L.share, align: "right" as const, format: (v: unknown) => formatShare(v as number, 1, locale) },
    ],
    rows: parts.map((p) => ({ name: p.name, value: p.value, share: p.share })),
  };
  const summary = `Waffle chart, ${cells} squares. ${parts.map((p) => `${p.name}: ${formatShare(p.share, 0, locale)}`).join(", ")}.`;
  const h = height ?? 220;

  return (
    <ChartFrame issueFormat={format} {...frame} height={h} issues={issues} table={table} summary={summary} legend={legend}>
      {({ width }) => <WafflePlot width={width} height={h} parts={parts} grid={grid} />}
    </ChartFrame>
  );
}

function WafflePlot({
  width,
  height,
  parts,
  grid,
}: {
  width: number;
  height: number;
  parts: { name: string; squares: number; color: string; share: number; row?: Row }[];
  grid: number;
}) {
  const locale = useLocale();
  const custom = useCustomTooltip();
  const L = useWords();
  const { active, setActive, keyProps } = useActiveIndex(parts.length, {
    describe: (i) => ({ row: parts[i].row }),
    announce: (i) => `${parts[i].name}: ${formatShare(parts[i].share, 0, locale)}`,
  });
  const size = Math.min(height, width);
  const gap = 2;
  const cell = (size - gap * (grid - 1)) / grid;
  const owner: number[] = [];
  parts.forEach((p, i) => {
    for (let k = 0; k < p.squares; k++) owner.push(i);
  });
  return (
    <>
    <svg width={width} height={size} role="group" aria-roledescription="chart" aria-label="Waffle chart. Use arrow keys to read parts." {...keyProps}>
      {owner.map((o, k) => {
        // fill column by column from the bottom-left so parts read as blocks
        const col = Math.floor(k / grid);
        const row = grid - 1 - (k % grid);
        return (
          <rect
            key={k}
            x={col * (cell + gap)}
            y={row * (cell + gap)}
            width={cell}
            height={cell}
            rx={Math.min(3, cell / 4)}
            style={{ fill: parts[o].color }}
            className={`clui-mark${active !== null && active !== o ? " clui-dim" : ""}`}
            onPointerEnter={() => setActive(o)}
            onPointerLeave={() => setActive(null)}
            onPointerDown={custom ? () => setActive(o) : undefined}
          >
            {!custom && <title>{`${parts[o].name}: ${formatShare(parts[o].share, 1, locale)}`}</title>}
          </rect>
        );
      })}
      {!custom && active !== null && parts[active] && (
        <g aria-hidden>
          <text x={size + 20} y={size / 2 - 8} className="clui-label-strong" style={{ fontSize: 22 }}>
            {formatShare(parts[active].share, 0, locale)}
          </text>
          <text x={size + 20} y={size / 2 + 14} className="clui-annot">
            {parts[active].name}
          </text>
        </g>
      )}
    </svg>
    {custom && active !== null && parts[active] && (
      <ChartTooltip x={size / 2} y={size / 2} width={width} height={size} row={parts[active].row}
        data={{ title: parts[active].name, rows: [{ label: L.share, value: formatShare(parts[active].share, 1, locale) }] }} />
    )}
    </>
  );
}
