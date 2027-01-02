"use client";
// core/drilldown.ts · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useState } from "react";
import { announceChart, type Crumb } from "./frame";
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
  /** Display the members of a folded slice as individual items. */
  unfolded?: boolean;
}

/** The same rows, also when a parent builds the array again on every render (`data={rows.filter(…)}`). */
function sameRows<T>(a: T[], b: T[]): boolean {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((row, i) => {
    const other = b[i];
    if (Object.is(row, other)) return true;
    if (!row || !other || typeof row !== "object" || typeof other !== "object") return false;
    const keys = Object.keys(row);
    return keys.length === Object.keys(other).length && keys.every((k) => Object.is((row as Record<string, unknown>)[k], (other as Record<string, unknown>)[k]));
  });
}

/** Shared chart hierarchy and breadcrumb state. Replacing the root returns to the top level. */
export function useDrilldown<T>(data: T[], drill: Drilldown<T> | undefined, rootLabel: string) {
  const [navigation, setNavigation] = useState<{ root: T[]; stack: Level<T>[] } | null>(null);
  const same = !!navigation && sameRows(navigation.root, data);
  const stack = same ? navigation.stack : [];
  if (navigation && !same) setNavigation(null);
  const level = stack[stack.length - 1];
  const resolve = (row: T, label: string): Level<T> | undefined => {
    const next = drill?.(row, label);
    if (!next) return;
    const branch = Array.isArray(next) ? { label, data: next } : { label: next.label ?? label, data: next.data };
    return branch.data.length ? branch : undefined;
  };
  const open = (branch: Level<T>) => {
    if (!branch.data.length) return;
    setNavigation({ root: data, stack: [...stack, branch] });
    announceChart(branch.label);
  };
  const go = (depth: number) => {
    setNavigation(depth ? { root: data, stack: stack.slice(0, depth) } : null);
    announceChart(stack[depth - 1]?.label ?? rootLabel);
  };
  const back = () => {
    if (!stack.length) return false;
    go(stack.length - 1);
    return true;
  };
  const onSelect = drill
    ? (e: ChartSelectEvent<T>) => {
        if (!e.row) return;
        const branch = resolve(e.row, e.label ?? "");
        if (branch) open(branch);
      }
    : undefined;
  const crumbs: Crumb[] | undefined = stack.length ? [
    { label: rootLabel, onClick: () => go(0) },
    ...stack.map((item, i) => ({ label: item.label, onClick: i < stack.length - 1 ? () => go(i + 1) : undefined })),
  ] : undefined;
  return { data: level?.data ?? data, onSelect, crumbs, depth: stack.length, level, stack, resolve, open, back };
}
