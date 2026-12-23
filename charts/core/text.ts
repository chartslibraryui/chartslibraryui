export {};
// core/text.ts · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/**
 * Deterministic text measurement. An approximation of a typical UI sans-serif, good to within a few pixels. It is
 * the same on the server, in tests and in the browser, which keeps layouts and screenshots stable.
 */

const NARROW = new Set("iljtfrI.,:;'|!()[]{} ".split(""));
const WIDE = new Set("mwMW@%&".split(""));

export function textWidth(text: string, fontSize = 12): number {
  let w = 0;
  for (const ch of text) {
    if (NARROW.has(ch)) w += 0.3;
    else if (WIDE.has(ch)) w += 0.86;
    else if (ch >= "0" && ch <= "9") w += 0.57;
    else if (ch >= "A" && ch <= "Z") w += 0.66;
    else if (ch.charCodeAt(0) > 0x2e80) w += 1; // CJK and similar full-width glyphs
    else w += 0.53;
  }
  return w * fontSize;
}

/** Shorten text with an ellipsis to fit maxWidth. */
export function truncate(text: string, maxWidth: number, fontSize = 12): string {
  if (textWidth(text, fontSize) <= maxWidth) return text;
  const chars = [...text];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textWidth(chars.slice(0, mid).join("") + "…", fontSize) <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo <= 0 ? "…" : chars.slice(0, lo).join("").trimEnd() + "…";
}

/**
 * Choose which labels to show along an axis so none overlap. Keeps the first and last label where possible
 * and an even stride in between.
 */
export function thinLabels(positions: number[], labels: string[], fontSize = 11, gap = 10): boolean[] {
  const n = positions.length;
  if (n === 0) return [];
  const widths = labels.map((l) => textWidth(l, fontSize));
  for (let stride = 1; stride <= n; stride++) {
    const keep = positions.map((_, i) => i % stride === 0);
    if (stride > 1 && (n - 1) % stride !== 0) {
      // try to keep the last label if it does not collide with the previous kept one
      let lastKept = n - 1 - ((n - 1) % stride);
      const fits =
        positions[n - 1] - widths[n - 1] / 2 - (positions[lastKept] + widths[lastKept] / 2) >= gap;
      if (fits) keep[n - 1] = true;
      else if (lastKept > 0) {
        keep[lastKept] = false;
        keep[n - 1] = true;
        lastKept = n - 1;
      }
    }
    let ok = true;
    let prev = -1;
    for (let i = 0; i < n && ok; i++) {
      if (!keep[i]) continue;
      if (prev >= 0 && positions[i] - widths[i] / 2 - (positions[prev] + widths[prev] / 2) < gap) ok = false;
      prev = i;
    }
    if (ok) return keep;
  }
  return positions.map((_, i) => i === 0);
}

const SINGULAR: Record<string, string> = { are: "is", have: "has", were: "was", "weren't": "wasn't", "don't": "doesn't" };

/** A count with its noun for data notes: "1 day", "14 days". */
export function plural(n: number, word: string, words = `${word}s`): string {
  return `${n} ${n === 1 ? word : words}`;
}

/** A verb that agrees with a count: agree(1, "are") is "is"; other verbs get an "s" ("show" → "shows"). */
export function agree(n: number, many: string): string {
  if (n !== 1) return many;
  return SINGULAR[many] ?? `${many}s`;
}
