"use client";
// core/drilldown.ts · ChartslibraryUI 1.7.4 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import { useEffect, useRef, useState } from "react";
import type { Crumb } from "./frame";
import type { ChartSelectEvent } from "./words";

/**
 * What a click on a mark drills into: the rows of the next level (same shape as `data`), optionally with the name
 * of that level for the breadcrumb (defaults to the clicked label). Return null/undefined (or no rows) when there is
 * nothing below.
 */
export type Drilldown<T> = (row: T, label: string) => T[] | { label?: string; data: T[] } | null | undefined;

interface Level<T> {
  label: string;
  data: T[];
}

/**
 * Drilldown state for a chart: the rows to draw now, the select handler that goes one level down, and the
 * breadcrumb path back up. A new `data` (e.g. a filter changed) returns to the top level.
 */
export function useDrilldown<T>(data: T[], drill: Drilldown<T> | undefined, rootLabel: string) {
  const [stack, setStack] = useState<Level<T>[]>([]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStack([]);
  }, [data]);

  const onSelect = drill
    ? (e: ChartSelectEvent<T>) => {
        if (!e.row) return;
        const label = e.label ?? "";
        const next = drill(e.row, label);
        if (!next) return;
        const level = Array.isArray(next) ? { label, data: next } : { label: next.label ?? label, data: next.data };
        if (!level.data?.length) return;
        setStack((s) => [...s, level]);
      }
    : undefined;

  const crumbs: Crumb[] | undefined = stack.length
    ? [
        { label: rootLabel, onClick: () => setStack([]) },
        ...stack.map((l, i) => ({ label: l.label, onClick: i < stack.length - 1 ? () => setStack((s) => s.slice(0, i + 1)) : undefined })),
      ]
    : undefined;

  return { data: stack.length ? stack[stack.length - 1].data : data, onSelect, crumbs, depth: stack.length };
}
