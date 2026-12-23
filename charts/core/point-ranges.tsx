import { localizedIssue, type Issue, type Row } from "./data";
// core/point-ranges.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
import { formatValue, type FormatInput } from "./format";
import type { TableColumn, TooltipRow } from "./frame";
import type { ChartWords } from "./words";

/** Map each measure key to the row keys for its absolute lower and upper bounds. */
export type PointRanges = Record<string, { low: string; high: string }>;

type Bounds = { low: number | null; high: number | null; interval: [number, number] | null };
type RangeSeries = { key: string; label?: string };
type PreparedRange = { key: string; label: string; lowKey: string; highKey: string; points: Bounds[] };

const numberOrNull = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;

export function preparePointRanges(
  rows: Row[],
  series: RangeSeries[],
  input: PointRanges | undefined,
  positiveOnly = false,
) {
  const issues: Issue[] = [];
  if (!input) return { bySeries: new Map<string, PreparedRange>(), issues };
  const names = new Set(series.map(({ key }) => key));
  const bySeries = new Map<string, PreparedRange>();
  let field = 0;
  const tableKey = () => {
    let candidate: string;
    do candidate = "__clui_bound_" + field++; while (names.has(candidate));
    return candidate;
  };
  for (const [key, spec] of Object.entries(input)) {
    const s = series.find((item) => item.key === key);
    if (!s || typeof spec?.low !== "string" || typeof spec.high !== "string") {
      issues.push({ level: "warning", ...localizedIssue(
        'Point range for "' + key + '" needs a plotted series and two row keys.',
        "L’intervalle de « " + key + " » nécessite une série tracée et deux clés de ligne.",
        "Der Bereich für „" + key + "“ benötigt eine dargestellte Reihe und zwei Zeilenschlüssel.",
      ) });
      continue;
    }
    const label = s.label ?? key;
    let invalid = 0;
    const points = rows.map((row): Bounds => {
      const low = numberOrNull(row?.[spec.low]);
      const high = numberOrNull(row?.[spec.high]);
      const interval: Bounds["interval"] =
        low !== null && high !== null && low <= high && (!positiveOnly || low > 0) ? [low, high] : null;
      if (!interval) invalid++;
      return { low, high, interval };
    });
    if (invalid) {
      issues.push({
        level: "warning",
        ...localizedIssue(
          label + ": " + invalid + (invalid === 1 ? " range is" : " ranges are") +
          " missing, non-numeric or reversed" + (positiveOnly ? " (log limits must also be positive)" : "") + ". Left out of the plot.",
          label + " : " + invalid + " intervalle(s) manquant(s), non numérique(s) ou inversé(s), ignoré(s)." + (positiveOnly ? " Sur un axe logarithmique, les bornes doivent aussi être positives." : ""),
          label + ": " + invalid + " fehlende, nicht numerische oder vertauschte Bereiche wurden ausgelassen." + (positiveOnly ? " Bei einer Log-Skala müssen die Grenzen auch positiv sein." : ""),
        ),
      });
    }
    bySeries.set(key, { key, label, lowKey: tableKey(), highKey: tableKey(), points });
  }
  return { bySeries, issues };
}

export type PreparedRanges = ReturnType<typeof preparePointRanges>["bySeries"];

export function rangeTable(ranges: PreparedRanges, words: ChartWords, format: (key: string) => FormatInput | undefined) {
  const columns: TableColumn[] = [];
  for (const spec of ranges.values()) {
    const formatter = (v: unknown) => formatValue(v as number | null, format(spec.key), { context: "table" });
    columns.push(
      { key: spec.lowKey, label: spec.label + " " + words.low, align: "right", format: formatter },
      { key: spec.highKey, label: spec.label + " " + words.high, align: "right", format: formatter },
    );
  }
  return {
    columns,
    cells(i: number): Row | undefined {
      if (!ranges.size) return undefined;
      const cells: Row = {};
      for (const spec of ranges.values()) {
        cells[spec.lowKey] = spec.points[i]?.low ?? null;
        cells[spec.highKey] = spec.points[i]?.high ?? null;
      }
      return cells;
    },
  };
}

export function rangeTooltip(spec: PreparedRange | undefined, i: number, words: ChartWords, format?: FormatInput): TooltipRow[] {
  if (!spec) return [];
  const point = spec.points[i];
  return [
    { label: spec.label + " " + words.low, value: formatValue(point?.low, format, { context: "tooltip" }) },
    { label: spec.label + " " + words.high, value: formatValue(point?.high, format, { context: "tooltip" }) },
  ];
}

/** Contrast outline keeps whiskers readable over both the plot surface and filled marks. */
export function RangeWhisker({ center, a, b, cap, horizontal }: {
  center: number;
  a: number;
  b: number;
  cap: number;
  horizontal?: boolean;
}) {
  const d = horizontal
    ? 'M' + a + ',' + center + 'H' + b + 'M' + a + ',' + (center - cap) + 'v' + (2 * cap) + 'M' + b + ',' + (center - cap) + 'v' + (2 * cap)
    : 'M' + center + ',' + a + 'V' + b + 'M' + (center - cap) + ',' + a + 'h' + (2 * cap) + 'M' + (center - cap) + ',' + b + 'h' + (2 * cap);
  return (
    <g className="clui-range-whisker" aria-hidden fill="none">
      <path d={d} style={{ stroke: "var(--clui-surface)" }} strokeWidth={3} />
      <path d={d} style={{ stroke: "var(--clui-ink)" }} strokeWidth={1} />
    </g>
  );
}
