export {};
// core/data.ts · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/**
 * Data checks. Charts never silently "fix" data: invalid input becomes an error message drawn on the chart,
 * and questionable input (missing values, duplicates, too many series) becomes a visible footnote.
 */

export type IssueLevel = "error" | "warning" | "note";

export interface Issue {
  level: IssueLevel;
  message: string;
  translations?: { fr: string; de: string };
}

/** Keep the original issue for callers while carrying the translated display text. */
export function localizedIssue(message: string, fr: string, de: string) {
  return { message, translations: { fr, de } };
}

function noteLanguage(locale?: string): "fr" | "de" | undefined {
  const language = locale?.split("-")[0].toLowerCase();
  return language === "fr" || language === "de" ? language : undefined;
}

export function issueMessage(issue: Pick<Issue, "message" | "translations">, locale?: string): string {
  const language = noteLanguage(locale);
  return (language && issue.translations?.[language]) || issue.message;
}

export function issuePrefix(level: IssueLevel, label: string, locale?: string): string {
  const warning = level === "warning";
  if (label !== (warning ? "Check" : "Note")) return label;
  const language = noteLanguage(locale);
  if (language === "fr") return warning ? "À vérifier" : "Note";
  if (language === "de") return warning ? "Prüfen" : "Hinweis";
  return label;
}

export type Row = Record<string, unknown>;

/** Number of incoming rows to retain. The caller validates and orders the retained rows as usual. */
export function liveWindowSize(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function latestRows<T>(rows: T[], size: number | undefined): T[] {
  return size !== undefined && Array.isArray(rows) && rows.length > size ? rows.slice(-size) : rows;
}


/**
 * The sign convention of a set of costs: most exports write costs as positive numbers, some ledgers as negative ones.
 * The more common sign wins, so a single credit or refund among the costs doesn't stop the chart. Only an even split,
 * where either reading could be right, is an error.
 */
export function costConvention(values: Iterable<number | null | undefined>): { multiplier: 1 | -1; issue?: Issue } {
  let negative = 0;
  let positive = 0;
  for (const value of values) {
    if (value == null || !Number.isFinite(value)) continue;
    if (value < 0) negative++;
    if (value > 0) positive++;
  }
  if (!negative) return { multiplier: 1 };
  if (negative === positive) {
    return { multiplier: 1, issue: { level: "error", message: "Mixed cost signs: as many costs are negative as positive. Write costs with one sign, and credits with the other." } };
  }
  if (negative < positive) {
    return { multiplier: 1, issue: { level: "note", ...localizedIssue(
      "Costs are positive here, so negative cost values are read as credits.",
      "Les coûts sont positifs. Les valeurs négatives sont traitées comme des avoirs.",
      "Kosten sind positiv. Negative Werte werden als Gutschriften behandelt.",
    ) } };
  }
  return {
    multiplier: -1,
    issue: { level: "note", ...localizedIssue(
      `Negative cost values are shown as positive expenses for comparison.${positive ? " Positive ones are read as credits." : ""}`,
      positive ? "Les coûts négatifs sont affichés comme des charges positives pour la comparaison. Les coûts positifs sont traités comme des avoirs." : "Les coûts négatifs sont affichés comme des charges positives pour la comparaison.",
      positive ? "Negative Kosten werden zum Vergleich als positive Ausgaben gezeigt. Positive Kosten gelten als Gutschriften." : "Negative Kosten werden zum Vergleich als positive Ausgaben gezeigt.",
    ) },
  };
}

/**
 * Props like `highlight`, `partialFrom` and `forecastFrom` name rows by their label. A name that matches no row
 * would silently mark nothing, so it becomes a visible warning that suggests the closest label.
 */
export function unmatchedNames(prop: string, key: string, wanted: unknown, ids: string[]): Issue[] {
  if (wanted === undefined || wanted === null || !ids.length) return [];
  const have = new Set(ids);
  const missing = (Array.isArray(wanted) ? wanted : [wanted]).map(String).filter((w) => !have.has(w));
  if (!missing.length) return [];
  const loose = (v: string) => v.replace(/[’'\s]/g, "").toLowerCase();
  const near = ids.find((id) => loose(id) === loose(missing[0]));
  const names = missing.slice(0, 3).map((m) => `"${m}"`).join(", ") + (missing.length > 3 ? ", …" : "");
  const one = missing.length === 1;
  return [
    {
      level: "warning",
      ...localizedIssue(
        `${prop}: ${names} ${one ? "is not a" : "are not"} "${key}" value${one ? "" : "s"}, so nothing is marked${near ? `. Did you mean "${near}"?` : "."}`,
        prop + ": aucune correspondance dans « " + key + " » pour " + names + ". Aucun repère affiché." + (near ? " Vouliez-vous dire « " + near + " » ?" : ""),
        prop + ": kein Treffer in „" + key + "“ für " + names + ". Es wird nichts markiert." + (near ? " Meinten Sie „" + near + "“?" : ""),
      ),
    },
  ];
}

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
  opts: { name?: string; xKey?: string; valueKeys: string[]; requireValues?: boolean; allowMissing?: boolean; maxSeries?: number },
): Issue[] {
  const issues: Issue[] = [];
  if (!Array.isArray(rows)) return [{ level: "error", message: "`data` must be an array of rows." }];
  if (rows.length === 0) return [{ level: "error", message: "No data to display." }];
  if (opts.requireValues !== false && opts.valueKeys.length === 0)
    return [{ level: "error", message: "No series to draw. Pass at least one key." }];
  const blank = rows.filter((r) => r == null || typeof r !== "object").length;
  if (blank) return [{ level: "error", message: `${plural(blank, "row")} ${blank === 1 ? "is" : "are"} empty (null or not an object). Remove ${blank === 1 ? "it" : "them"} before charting.` }];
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
        .map((i) => {
          const v = (rows as Row[])[i][key];
          // JSON.stringify(Infinity) is "null", which hides the real problem
          if (typeof v === "number") return Number.isNaN(v) ? "not a number" : v > 0 ? "infinite" : "−infinite";
          return JSON.stringify(v);
        })
        .join(", ");
      issues.push({
        level: "error",
        message: `"${key}" has ${plural(c.invalid, "non-numeric value")} (${sample}${c.invalid > 3 ? ", …" : ""}). Convert to numbers before charting.`,
      });
    }
    if (c.missing && c.missing === rows.length) {
      issues.push({ level: "warning", ...localizedIssue(
        `"${key}" has no values.`,
        `« ${key} » ne contient aucune valeur.`,
        `„${key}“ enthält keine Werte.`,
      ) });
    } else if (c.missing && opts.allowMissing !== false) {
      issues.push({
        level: "note",
        ...localizedIssue(
          `"${key}": ${plural(c.missing, "missing value")}, shown as gaps.`,
          `« ${key} » : valeurs manquantes affichées comme des trous dans la courbe : ${c.missing}.`,
          `„${key}“: Fehlende Werte werden als Lücken angezeigt. Anzahl: ${c.missing}.`,
        ),
      });
    } else if (c.missing) {
      issues.push({
        level: "warning",
        ...localizedIssue(
          `"${key}": ${plural(c.missing, "missing value")} not drawn.`,
          `« ${key} » : valeurs manquantes ignorées : ${c.missing}.`,
          `„${key}“: Fehlende Werte werden ausgelassen. Anzahl: ${c.missing}.`,
        ),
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
        ...localizedIssue(
          `Duplicate ${opts.xKey} values: ${dups
          .slice(0, 3)
          .map(([k]) => `"${k}"`)
          .join(
            ", ",
          )}${dups.length > 3 ? "…" : ""}. Each row is drawn separately; aggregate first if that is not intended.`,
          `Valeurs ${opts.xKey} en double : ${dups
          .slice(0, 3)
          .map(([k]) => `"${k}"`)
          .join(
            ", ",
          )}${dups.length > 3 ? "…" : ""}. Chaque ligne est tracée séparément. Regroupez-les si nécessaire.`,
          `Doppelte ${opts.xKey}-Werte: ${dups
          .slice(0, 3)
          .map(([k]) => `"${k}"`)
          .join(
            ", ",
          )}${dups.length > 3 ? "…" : ""}. Jede Zeile wird einzeln gezeichnet. Fassen Sie sie bei Bedarf zusammen.`,
        ),
      });
    }
  }
  // x values written as dates must be real dates, even on a category axis: 2026-02-30 is a typo, not a label.
  if (opts.xKey) {
    const first = (rows as Row[]).find((r) => r?.[opts.xKey!] != null)?.[opts.xKey];
    if (typeof first === "string" && DATE_LIKE.test(first.trim())) {
      const bad: string[] = [];
      for (const r of rows as Row[]) {
        const v = r?.[opts.xKey];
        if (typeof v === "string" && DATE_LIKE.test(v.trim()) && parseDate(v) === null) bad.push(v);
      }
      if (bad.length)
        issues.push({
          level: "error",
          message: `${plural(bad.length, `${opts.xKey} value`)} ${bad.length === 1 ? "is not a real date" : "are not real dates"} (${bad
            .slice(0, 3)
            .map((b) => `"${b}"`)
            .join(", ")}). Use ISO dates such as 2026-03-01.`,
        });
    }
  }
  if (opts.maxSeries && opts.valueKeys.length > opts.maxSeries) {
    issues.push({
      level: "warning",
      ...localizedIssue(
        `${opts.valueKeys.length} series exceeds the ${opts.maxSeries}-colour palette; series after ${opts.maxSeries} are grey. Consider small multiples or grouping into "Other".`,
        `La palette a ${opts.maxSeries} couleurs pour ${opts.valueKeys.length} séries. Les séries après la ${opts.maxSeries}e sont grises. Envisagez des petits multiples ou un groupe « Autres ».`,
        `Die Palette hat ${opts.maxSeries} Farben für ${opts.valueKeys.length} Reihen. Reihen nach Nummer ${opts.maxSeries} sind grau. Verwenden Sie bei Bedarf kleine Mehrfachdiagramme oder eine Gruppe „Andere“.`,
      ),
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

/** Strings that are meant as dates: 2026-03-01, 2026/3/1, 2026.03.01, 03/01/2026. */
const DATE_LIKE = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})(?:[T ]|$)/;
export const looksLikeDate = (value: unknown): value is string => typeof value === "string" && DATE_LIKE.test(value.trim());
const YMD =/^(\d{4})([-/.])(\d{1,2})(?:\2(\d{1,2}))?(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;
const MDY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const ZONED = /(?:Z|GMT|UTC|[+-]\d{2}:?\d{2})\s*$/i;

/**
 * Parse a date-like value to a calendar timestamp (ms, read in UTC). Charts work in calendar time: a `Date`, or a
 * datetime without an offset ("2026-01-01T09:00"), keeps its wall-clock date in every time zone, so January stays
 * January in Amsterdam, Tokyo and New York. Strings with Z or an offset are exact instants. Impossible dates
 * (2026-02-30, 2026/02/30, 02/30/2026) return null, so the chart reports them.
 */
export function parseDate(v: unknown): number | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    return Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes(), v.getSeconds(), v.getMilliseconds());
  }
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string" || !v.trim()) return null;
  const s = v.trim();
  const ymd = YMD.exec(s);
  if (ymd) {
    const [, y, , m, d, hh, mm, ss, ms, zone] = ymd;
    const day = d ? Number(d) : 1;
    if (!realDate(Number(y), Number(m), day)) return null;
    if (hh !== undefined && (Number(hh) > 23 || Number(mm) > 59 || Number(ss ?? 0) > 59)) return null;
    const wall = Date.UTC(Number(y), Number(m) - 1, day, Number(hh ?? 0), Number(mm ?? 0), Number(ss ?? 0), Number((ms ?? "0").padEnd(3, "0")));
    if (!zone || zone.toUpperCase() === "Z") return wall;
    const sign = zone[0] === "-" ? -1 : 1;
    const digits = zone.slice(1).replace(":", "");
    return wall - sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2))) * 60000;
  }
  // US order, as Date.parse reads it: 03/01/2026.
  const us = MDY.exec(s);
  if (us) return realDate(Number(us[3]), Number(us[1]), Number(us[2])) ? Date.UTC(Number(us[3]), Number(us[1]) - 1, Number(us[2])) : null;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return null;
  // Text dates ("Mar 1, 2026") parse in local time: keep their wall-clock date. Ones with a zone are exact instants.
  return ZONED.test(s) ? t : parseDate(new Date(t));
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
