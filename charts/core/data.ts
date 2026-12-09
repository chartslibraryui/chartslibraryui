export {};
// core/data.ts · ChartslibraryUI 1.6.1 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading
/**
 * Data checks. Charts never silently "fix" data: invalid input becomes an error message drawn on the chart,
 * and questionable input (missing values, duplicates, too many series) becomes a visible footnote.
 */

export type IssueLevel = "error" | "warning" | "note";

export interface Issue {
  level: IssueLevel;
  message: string;
}

export type Row = Record<string, unknown>;

export function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Read a numeric cell: finite numbers pass, null/undefined are "missing", anything else is "invalid". */
export function readNum(v: unknown): { value: number | null; state: "ok" | "missing" | "invalid" } {
  if (v === null || v === undefined) return { value: null, state: "missing" };
  if (typeof v === "number") {
    if (Number.isFinite(v)) return { value: v, state: "ok" };
    if (Number.isNaN(v)) return { value: null, state: "missing" };
    return { value: null, state: "invalid" };
  }
  return { value: null, state: "invalid" };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Extract a numeric column with counts of missing / invalid cells. */
export function column(rows: Row[], key: string) {
  let missing = 0;
  let invalid = 0;
  const invalidRows: number[] = [];
  // Same rules as readNum, without an object per cell (a million rows would mean a million allocations).
  const values: (number | null)[] = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const v = rows[i]?.[key];
    if (typeof v === "number" && Number.isFinite(v)) values[i] = v;
    else {
      values[i] = null;
      if (v === null || v === undefined || (typeof v === "number" && Number.isNaN(v))) missing++;
      else {
        invalid++;
        invalidRows.push(i);
      }
    }
  }
  return { values, missing, invalid, invalidRows };
}

/** Standard checks for row-based charts. Returns issues; callers add chart-specific ones. */
export function checkRows(
  rows: unknown,
  opts: { name?: string; xKey?: string; valueKeys: string[]; allowMissing?: boolean; maxSeries?: number },
): Issue[] {
  const issues: Issue[] = [];
  if (!Array.isArray(rows)) return [{ level: "error", message: "`data` must be an array of rows." }];
  if (rows.length === 0) return [{ level: "error", message: "No data to display." }];
  if (opts.valueKeys.length === 0)
    return [{ level: "error", message: "No series to draw. Pass at least one key." }];
  if (opts.xKey && !rows.some((r) => r && (r as Row)[opts.xKey!] !== undefined)) {
    issues.push({ level: "error", message: `No row has the x key "${opts.xKey}".` });
  }
  for (const key of opts.valueKeys) {
    const present = rows.some((r) => r && key in (r as Row));
    if (!present) {
      issues.push({ level: "error", message: `No row has the key "${key}".` });
      continue;
    }
    const c = column(rows as Row[], key);
    if (c.invalid) {
      const sample = c.invalidRows
        .slice(0, 3)
        .map((i) => JSON.stringify((rows as Row[])[i][key]))
        .join(", ");
      issues.push({
        level: "error",
        message: `"${key}" has ${plural(c.invalid, "non-numeric value")} (${sample}${c.invalid > 3 ? ", …" : ""}). Convert to numbers before charting.`,
      });
    }
    if (c.missing && c.missing === rows.length) {
      issues.push({ level: "warning", message: `"${key}" has no values.` });
    } else if (c.missing && opts.allowMissing !== false) {
      issues.push({
        level: "note",
        message: `"${key}": ${plural(c.missing, "missing value")}, shown as gaps.`,
      });
    } else if (c.missing) {
      issues.push({
        level: "warning",
        message: `"${key}": ${plural(c.missing, "missing value")} not drawn.`,
      });
    }
  }
  // Strictly increasing numbers (timestamps in ms, the usual large series) can't repeat: skip the counting pass,
  // which costs about a second at a million rows.
  let increasing = !!opts.xKey;
  if (opts.xKey) {
    let prev = -Infinity;
    for (const r of rows as Row[]) {
      const v = r?.[opts.xKey];
      if (typeof v !== "number" || !(v > prev)) {
        increasing = false;
        break;
      }
      prev = v;
    }
  }
  if (opts.xKey && !increasing) {
    const seen = new Map<string, number>();
    for (const r of rows as Row[]) {
      const k = String(r?.[opts.xKey]);
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    const dups = [...seen.entries()].filter(([, n]) => n > 1);
    if (dups.length) {
      issues.push({
        level: "warning",
        message: `Duplicate ${opts.xKey} values: ${dups
          .slice(0, 3)
          .map(([k]) => `"${k}"`)
          .join(
            ", ",
          )}${dups.length > 3 ? "…" : ""}. Each row is drawn separately; aggregate first if that is not intended.`,
      });
    }
  }
  if (opts.maxSeries && opts.valueKeys.length > opts.maxSeries) {
    issues.push({
      level: "warning",
      message: `${opts.valueKeys.length} series exceeds the ${opts.maxSeries}-colour palette; series after ${opts.maxSeries} are grey. Consider small multiples or grouping into "Other".`,
    });
  }
  return issues;
}

export const hasError = (issues: Issue[]) => issues.some((i) => i.level === "error");

/** True for a real calendar day: 2026-02-30 and 2026-13-01 are not. */
function realDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Parse a date-like value to UTC ms. Impossible dates (2026-02-30) return null, so the chart reports them. Date-only ISO strings ("2026-03-01") are read as UTC midnight. */
export function parseDate(v: unknown): number | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.getTime();
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string" || !v.trim()) return null;
  const s = v.trim();
  const dateOnly = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return realDate(Number(y), Number(m), d ? Number(d) : 1) ? Date.UTC(Number(y), Number(m) - 1, d ? Number(d) : 1) : null;
  }
  // Date.parse rolls impossible days over (2026-02-30 → 2 March): check the calendar part of ISO strings first.
  const iso = /^(\d{4})-(\d{2})-(\d{2})[T ]/.exec(s);
  if (iso && !realDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

export function sum(values: (number | null)[]): number {
  let s = 0;
  for (const v of values) if (v !== null && Number.isFinite(v)) s += v;
  return s;
}

export function extent(values: (number | null | undefined)[]): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v === null || v === undefined || !Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return lo === Infinity ? null : [lo, hi];
}

/** Quantile of a sorted array (linear interpolation, R-7). */
export function quantile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN;
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
}

/** Convert row data to CSV (RFC 4180), guarding against spreadsheet formula injection. */
export function toCSV(columns: { key: string; label: string }[], rows: Row[]): string {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = v instanceof Date ? v.toISOString() : String(v);
    // numbers (e.g. -5) are data, not formulas; anything else is checked by its text
    if (typeof v !== "number" && typeof v !== "bigint" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => cell(c.label)).join(",")];
  for (const r of rows) lines.push(columns.map((c) => cell(r[c.key])).join(","));
  return lines.join("\r\n");
}
