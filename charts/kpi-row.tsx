"use client";
// kpi-row.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { CSSProperties } from "react";
import { KpiTile, type KpiTileProps } from "./kpi-tile";
import { ChartMessage } from "./core/frame";

export interface KpiRowProps {
  /** The tiles, each with the same props as KpiTile (label, value, compare, format, trend…). */
  items: (KpiTileProps & { id?: string })[];
  /** Minimum tile width before tiles wrap to a new row. Default 200. */
  minTileWidth?: number;
  /** Extra class names on the chart's outer element. */
  className?: string;
  /** Accessible name for the group. */
  label?: string;
}

/**
 * A row of headline numbers that wraps responsively. Keep it to the three to five numbers a reader should see
 * first; everything else belongs in a chart or a table.
 */
export function KpiRow({ items, minTileWidth = 200, className, label = "Key metrics" }: KpiRowProps) {
  if (!Array.isArray(items) || !items.length)
    return (
      <section className={["clui", className].filter(Boolean).join(" ")} aria-label={label}>
        <ChartMessage issues={[{ level: "error", message: "No data to display." }]} height={96} />
      </section>
    );
  return (
    <section
      className={["clui clui-kpi-row", className].filter(Boolean).join(" ")}
      style={{ "--clui-kpi-min": `${minTileWidth}px` } as CSSProperties}
      aria-label={label}
    >
      {items.map((item, i) => (
        <KpiTile key={item.id ?? `${i}-${item.label}`} {...item} />
      ))}
    </section>
  );
}
