export {};
// core/path.ts · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/** SVG path builders. Points that are null create gaps, so missing data is never interpolated. */

export type Point = [number, number];
export type MaybePoint = Point | null;
export type Curve = "linear" | "monotone" | "step" | "step-before";

const r = (v: number) => Math.round(v * 10) / 10;

/** Split a point list into runs of consecutive non-null points. */
export function segments(points: MaybePoint[]): Point[][] {
  const out: Point[][] = [];
  let run: Point[] = [];
  for (const p of points) {
    if (p && Number.isFinite(p[0]) && Number.isFinite(p[1])) run.push(p);
    else if (run.length) {
      out.push(run);
      run = [];
    }
  }
  if (run.length) out.push(run);
  return out;
}

function monotoneTangents(pts: Point[]): number[] {
  const n = pts.length;
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    m.push(dx === 0 ? 0 : (pts[i + 1][1] - pts[i][1]) / dx);
  }
  const t: number[] = new Array(n);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * m[i];
      t[i + 1] = tau * b * m[i];
    }
  }
  return t;
}

/** Path commands for one run, without the leading move. */
function runCommands(pts: Point[], curve: Curve): string {
  if (pts.length === 1) return "";
  let d = "";
  if (curve === "step") {
    for (let i = 1; i < pts.length; i++) d += `H${r(pts[i][0])}V${r(pts[i][1])}`;
    return d;
  }
  if (curve === "step-before") {
    for (let i = 1; i < pts.length; i++) d += `V${r(pts[i][1])}H${r(pts[i][0])}`;
    return d;
  }
  if (curve === "monotone" && pts.length > 2) {
    const t = monotoneTangents(pts);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const dx = (x1 - x0) / 3;
      d += `C${r(x0 + dx)},${r(y0 + t[i] * dx)},${r(x1 - dx)},${r(y1 - t[i + 1] * dx)},${r(x1)},${r(y1)}`;
    }
    return d;
  }
  for (let i = 1; i < pts.length; i++) d += `L${r(pts[i][0])},${r(pts[i][1])}`;
  return d;
}

/** A line through the points; nulls break the line. Single isolated points produce no path (draw a dot). */
export function linePath(points: MaybePoint[], curve: Curve = "linear"): string {
  return segments(points)
    .filter((s) => s.length > 1)
    .map((s) => `M${r(s[0][0])},${r(s[0][1])}${runCommands(s, curve)}`)
    .join("");
}

/** Points that have no neighbour on either side; they need a visible dot because a line can't show them. */
export function isolatedPoints(points: MaybePoint[]): Point[] {
  return segments(points)
    .filter((s) => s.length === 1)
    .map((s) => s[0]);
}

/**
 * Area between a top line and a baseline. `base` is a constant y (e.g. the zero line) or a matching list of points
 * (stacked areas). Gaps in either list break the area.
 */
export function areaPath(top: MaybePoint[], base: number | MaybePoint[], curve: Curve = "linear"): string {
  const bottom: MaybePoint[] = typeof base === "number" ? top.map((p) => (p ? [p[0], base] : null)) : base;
  const ok = (p: MaybePoint | undefined): p is Point => !!p && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const runs: number[][] = [];
  let run: number[] = [];
  top.forEach((p, i) => {
    if (ok(p) && ok(bottom[i])) run.push(i);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length) runs.push(run);
  const bottomCurve: Curve = curve === "step" ? "step-before" : curve === "step-before" ? "step" : curve;
  let d = "";
  for (const idx of runs) {
    if (idx.length < 2) continue;
    const t = idx.map((i) => top[i] as Point);
    const b = idx.map((i) => bottom[i] as Point).reverse();
    d += `M${r(t[0][0])},${r(t[0][1])}${runCommands(t, curve)}`;
    d += `L${r(b[0][0])},${r(b[0][1])}${runCommands(b, bottomCurve)}Z`;
  }
  return d;
}

export type BarEnd = "up" | "down" | "left" | "right";

/**
 * A bar with a rounded data end and a square baseline. (x, y) is the top-left corner. `end` says which side
 * carries the value.
 */
export function barPath(x: number, y: number, w: number, h: number, radius = 4, end: BarEnd = "up"): string {
  if (w <= 0 || h <= 0) return "";
  const rad = Math.max(0, Math.min(radius, end === "up" || end === "down" ? w / 2 : h / 2, end === "up" || end === "down" ? h : w));
  const x1 = x + w;
  const y1 = y + h;
  const a = (ex: number, ey: number) => `A${r(rad)},${r(rad)} 0 0 1 ${r(ex)},${r(ey)}`;
  switch (end) {
    case "up":
      return `M${r(x)},${r(y1)}V${r(y + rad)}${a(x + rad, y)}H${r(x1 - rad)}${a(x1, y + rad)}V${r(y1)}Z`;
    case "down":
      return `M${r(x1)},${r(y)}V${r(y1 - rad)}${a(x1 - rad, y1)}H${r(x + rad)}${a(x, y1 - rad)}V${r(y)}Z`;
    case "right":
      return `M${r(x)},${r(y)}H${r(x1 - rad)}${a(x1, y + rad)}V${r(y1 - rad)}${a(x1 - rad, y1)}H${r(x)}Z`;
    case "left":
      return `M${r(x1)},${r(y1)}H${r(x + rad)}${a(x, y1 - rad)}V${r(y + rad)}${a(x + rad, y)}H${r(x1)}Z`;
  }
}

/** Rectangle with all four corners rounded (cells, tiles, segments). */
export function roundedRect(x: number, y: number, w: number, h: number, radius = 2): string {
  if (w <= 0 || h <= 0) return "";
  const rad = Math.max(0, Math.min(radius, w / 2, h / 2));
  const a = (ex: number, ey: number) => `A${r(rad)},${r(rad)} 0 0 1 ${r(ex)},${r(ey)}`;
  return `M${r(x + rad)},${r(y)}H${r(x + w - rad)}${a(x + w, y + rad)}V${r(y + h - rad)}${a(x + w - rad, y + h)}H${r(
    x + rad,
  )}${a(x, y + h - rad)}V${r(y + rad)}${a(x + rad, y)}Z`;
}

/** Donut / pie sector. Angles in radians, 0 = 12 o'clock, clockwise. */
export function arcPath(cx: number, cy: number, inner: number, outer: number, start: number, end: number): string {
  const sweep = end - start;
  if (sweep <= 0) return "";
  if (sweep >= Math.PI * 2 - 1e-6) {
    // full ring: two halves
    const mid = start + Math.PI;
    return arcPath(cx, cy, inner, outer, start, mid) + arcPath(cx, cy, inner, outer, mid, start + Math.PI * 2 - 1e-6);
  }
  const p = (rad: number, a: number): Point => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
  const large = sweep > Math.PI ? 1 : 0;
  const [ox0, oy0] = p(outer, start);
  const [ox1, oy1] = p(outer, end);
  let d = `M${r(ox0)},${r(oy0)}A${r(outer)},${r(outer)} 0 ${large} 1 ${r(ox1)},${r(oy1)}`;
  if (inner > 0) {
    const [ix1, iy1] = p(inner, end);
    const [ix0, iy0] = p(inner, start);
    d += `L${r(ix1)},${r(iy1)}A${r(inner)},${r(inner)} 0 ${large} 0 ${r(ix0)},${r(iy0)}Z`;
  } else {
    d += `L${r(cx)},${r(cy)}Z`;
  }
  return d;
}

/**
 * Reduce a line to at most four points per pixel column (first, lowest, highest, last: the "M4" method) so a series
 * of 100k+ points draws as fast as a few thousand and looks the same at that width. Gaps (nulls) are kept.
 * Points must be in x order. Returns the input unchanged when it is already small enough.
 */
export function reduceToPixels(points: MaybePoint[], pixelWidth: number): MaybePoint[] {
  if (points.length <= Math.max(16, pixelWidth * 4)) return points;
  const out: MaybePoint[] = [];
  let col = NaN;
  let first: Point | null = null;
  let last: Point | null = null;
  let lo: Point | null = null;
  let hi: Point | null = null;
  const flush = () => {
    if (!first) return;
    const pts = [first, lo!, hi!, last!].filter((p, i, a) => a.indexOf(p) === i);
    pts.sort((a, b) => a[0] - b[0]);
    out.push(...pts);
    first = last = lo = hi = null;
  };
  for (const p of points) {
    if (!p) {
      flush();
      if (out.length && out[out.length - 1] !== null) out.push(null);
      col = NaN;
      continue;
    }
    const c = Math.floor(p[0]);
    if (c !== col) {
      flush();
      col = c;
    }
    if (!first) first = lo = hi = p;
    if (p[1] < lo![1]) lo = p;
    if (p[1] > hi![1]) hi = p;
    last = p;
  }
  flush();
  return out;
}
