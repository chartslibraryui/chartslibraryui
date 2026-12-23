// Three-way line merge (diff3) for `chartslibraryui update`. Zero dependencies; runs locally, nothing leaves the machine.

/** Lines with their line endings, so a merge keeps the file byte for byte where nothing changed. */
export const splitLines = (text) => (text === "" ? [] : text.split(/(?<=\n)/));

/** For each line of `a`, the index of its matching line in `b` in a longest common subsequence, or -1. */
export function lcsMatches(a, b) {
  const match = new Array(a.length).fill(-1);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) match[start] = start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) match[--endA] = --endB;
  const n = endA - start, m = endB - start;
  if (n === 0 || m === 0) return match;
  // lengths[i][j] = LCS of a[start+i..endA) and b[start+j..endB)
  const w = m + 1;
  const len = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      len[i * w + j] = a[start + i] === b[start + j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[start + i] === b[start + j]) {
      match[start + i] = start + j;
      i++;
      j++;
    } else if (len[(i + 1) * w + j] >= len[i * w + j + 1]) i++;
    else j++;
  }
  return match;
}

const same = (x, y) => x.length === y.length && x.every((line, k) => line === y[k]);

/**
 * Merge `ours` (the user's file) and `theirs` (the new release), both derived from `base` (the release first installed).
 * Returns { clean, text, conflicts }: on a conflict, `text` holds both sides between markers and each conflict gives
 * its 1-based line range in `ours` (`oursStart`..`oursEnd`; `oursEnd` < `oursStart` when the user's side is empty).
 */
export function merge3(base, ours, theirs, { oursLabel = "yours", theirsLabel = "new version" } = {}) {
  // Work in LF; give the result the user's line endings back.
  const crlf = /\r\n/.test(ours);
  const lf = (s) => s.replace(/\r\n/g, "\n");
  const O = splitLines(lf(base)), A = splitLines(lf(ours)), B = splitLines(lf(theirs));
  const mA = lcsMatches(O, A), mB = lcsMatches(O, B);
  const out = [];
  const conflicts = [];
  let i = 0, a = 0, b = 0;
  for (;;) {
    let k = 0;
    while (i + k < O.length && mA[i + k] === a + k && mB[i + k] === b + k) k++;
    if (k > 0) {
      out.push(...O.slice(i, i + k));
      i += k;
      a += k;
      b += k;
      continue;
    }
    let o = i;
    while (o < O.length && (mA[o] === -1 || mB[o] === -1)) o++;
    const aEnd = o < O.length ? mA[o] : A.length;
    const bEnd = o < O.length ? mB[o] : B.length;
    if (o === i && aEnd === a && bEnd === b) break; // end of all three
    const oc = O.slice(i, o), ac = A.slice(a, aEnd), bc = B.slice(b, bEnd);
    if (same(ac, oc)) out.push(...bc);
    else if (same(bc, oc) || same(ac, bc)) out.push(...ac);
    else {
      conflicts.push({ oursStart: a + 1, oursEnd: aEnd });
      const nl = (chunk) => (chunk.length && !chunk[chunk.length - 1].endsWith("\n") ? [...chunk.slice(0, -1), chunk[chunk.length - 1] + "\n"] : chunk);
      out.push(`<<<<<<< ${oursLabel}\n`, ...nl(ac), "=======\n", ...nl(bc), `>>>>>>> ${theirsLabel}\n`);
    }
    i = o;
    a = aEnd;
    b = bEnd;
  }
  const text = out.join("");
  return { clean: conflicts.length === 0, text: crlf ? text.replace(/\n/g, "\r\n") : text, conflicts };
}
