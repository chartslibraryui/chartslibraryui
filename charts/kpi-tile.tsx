"use client";
// kpi-tile.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { ReactNode } from "react";
import { arrowGlyph, toneOf, toneText, toneWord, type Favorable } from "./core/color";
import { formatChange, formatDelta, formatValue, type FormatInput } from "./core/format";
import { useFormat, useLocale } from "./core/provider";
import { Sparkline } from "./sparkline";
import { useWords, type ChartWords } from "./core/words";

export interface KpiTileProps {
  /** Translate the tile's own words ("Forecast", "Partial"). See ChartWordsProvider. */
  words?: Partial<ChartWords>;
  /** Sentence case, no trailing colon: "Annual recurring revenue". */
  label: string;
  /** The headline number. null or undefined shows a missing value, never 0. */
  value: number | null | undefined;
  /** Number format for values: "currency", "percent", "integer", "compact" or a format object. */
  format?: FormatInput;
  /** Comparison value (prior period, plan, target). */
  compare?: number | null;
  /** Names the comparison: "vs last year", "vs plan". */
  compareLabel?: string;
  /** Is up good? "down" for costs, churn, latency. Default "up". */
  favorable?: Favorable;
  /** How to express the change. Default: "both" for currency/number, "absolute" (pp) for percentages. */
  delta?: "absolute" | "relative" | "both" | "none";
  /** Optional trend, oldest first. */
  trend?: (number | null)[];
  /** Extra line under the delta (e.g. "Target $20M"). */
  footnote?: ReactNode;
  /** Extra class names on the chart's outer element. */
  className?: string;
  /** Mark the value as a forecast or partial period. */
  status?: "forecast" | "partial";
}

/**
 * A headline number with its comparison. The arrow follows the sign; the colour follows `favorable`, and the
 * accessible text says "favorable" or "unfavorable" so meaning never depends on colour alone.
 */
export function KpiTile({
  label,
  value,
  format: formatIn,
  compare,
  compareLabel = "vs prior period",
  favorable = "up",
  delta: deltaMode,
  trend,
  footnote,
  className,
  status,
  words}: KpiTileProps) {
  const format = useFormat(formatIn);
  const locale = useLocale(format);
  const L = useWords(words);
  const isPercent = typeof format === "object" ? format.kind === "percent" : format === "percent";
  const mode = deltaMode ?? (isPercent ? "absolute" : "both");
  const hasCompare = typeof compare === "number" && Number.isFinite(compare) && typeof value === "number";
  const diff = hasCompare ? (value as number) - (compare as number) : null;
  const tone = toneOf(diff, favorable);
  const abs = formatDelta(diff, format);
  const rel = hasCompare ? formatChange(value, compare, 1, locale) : "–";
  const deltaText =
    mode === "absolute" ? abs : mode === "relative" ? rel : mode === "both" ? (rel === "–" ? abs : `${abs} (${rel})`) : "";
  const valueText = formatValue(value, format, { context: "label" });
  const sr = `${label}: ${valueText}${status ? ` (${status})` : ""}.${
    hasCompare && mode !== "none" ? ` ${deltaText} ${compareLabel}, ${toneWord(tone)}.` : ""
  }`;

  return (
    <div className={["clui clui-kpi", className].filter(Boolean).join(" ")} role="group" aria-label={sr}>
      <div className="clui-kpi-label" title={label}>
        {label}
        {status && <span style={{ marginLeft: 6, color: "var(--clui-ink-3)" }}>· {status === "forecast" ? L.forecast : L.partial}</span>}
      </div>
      <div className="clui-kpi-foot">
        <div style={{ minWidth: 0 }}>
          <div className="clui-kpi-value" aria-hidden>
            {valueText}
          </div>
          {hasCompare && mode !== "none" && (
            <div className="clui-kpi-delta" aria-hidden>
              <span style={{ color: toneText(tone), fontWeight: 500 }}>
                {arrowGlyph(diff) && <span style={{ fontSize: 9, marginRight: 3 }}>{arrowGlyph(diff)}</span>}
                {deltaText}
              </span>
              <span className="clui-kpi-delta-muted">{compareLabel}</span>
            </div>
          )}
        </div>
        {trend && trend.length > 1 && (
          <div className="clui-kpi-spark" style={{ width: 84, flexShrink: 0 }} aria-hidden>
            <Sparkline data={trend} height={30} format={format} label={label} />
          </div>
        )}
      </div>
      {footnote && <div className="clui-kpi-delta clui-kpi-delta-muted">{footnote}</div>}
    </div>
  );
}
