"use client";
// scatter-chart.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement } from "react";
import { AXIS_FONT, XGrid, YGrid, axisWidth } from "./core/axis";
import { color as tokens } from "./core/color";
import { localizedIssue, readNum, type Issue, type Row } from "./core/data";
import { formatValue, logTickFormatter, tickFormatter, type FormatInput } from "./core/format";
import { useFormat } from "./core/provider";
import {
  ChartFrame,
  ChartTooltip,
  localPoint,
  useActiveIndex,
  useSeriesToggle,
  type FrameProps,
  type LegendItem,
} from "./core/frame";
import { linearScale, logDomain, logScale, outsideAxis, validAxisDomain, valueDomain } from "./core/scale";
import { textWidth, plural, agree } from "./core/text";

export interface ScatterChartProps<T extends object = Row> extends FrameProps<T> {
  /** Rows to draw, one object per row. See the Data section for the shape. */
  data: T[];
  /** Key of the x value (a number) in each row. */
  x: string;
  /** Key of the y value (a number) in each row. */
  y: string;
  /** Optional bubble size key (area is proportional to the value). */
  size?: string;
  /** Optional group key; up to 3 groups get distinct colours. */
  group?: string;
  /** Key used to name points in tooltips and labels. */
  name?: string;
  /** Text for the x values in the legend, tooltip and table. */
  xLabel?: string;
  /** Text for the y values in the legend, tooltip and table. */
  yLabel?: string;
  /** Number format for the x axis. */
  xFormat?: FormatInput;
  /** Number format for the y axis. */
  format?: FormatInput;
  /** Older name for `format`.
   * @aliasFor format
   */
  yFormat?: FormatInput;
  /** Number format for the bubble size in the tooltip and table. */
  sizeFormat?: FormatInput;
  /** Names of points to label directly. */
  labelPoints?: string[];
  /** Reference lines splitting the plot into quadrants. */
  xRef?: number;
  /** Optional y value for a horizontal reference line (e.g. the average). */
  yRef?: number;
  /** Least-squares trend line. */
  trend?: boolean;
  /** Include zero on the axes. Default false: position encodes value, so zero isn't required. */
  zero?: boolean;
  /** Point names to emphasise; others are grey. */
  highlight?: string[];
}

// Keep MCP's first declaration stable.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface ScatterChartProps<T extends object = Row> {
  /** Fixed x bounds. Use null to compute either end automatically. */
  xDomain?: [number | null, number | null];
  /** Fixed y bounds. Use null to compute either end automatically. */
  yDomain?: [number | null, number | null];
  /** A log x axis leaves nonpositive coordinates out of the plot. */
  xScale?: "linear" | "log";
  /** A log y axis leaves nonpositive coordinates out of the plot. */
  yScale?: "linear" | "log";
}

/** Dense plots draw their marks on a canvas and keep the axes and interactions in SVG. */
const CANVAS_MIN = 5000;
const CELL = 24;
const HIT_RADIUS = 40;

interface Pt {
  i: number;
  x: number;
  y: number;
  s: number | null;
  g: string;
  n: string;
}

/**
 * The relationship between two measures, one point per item. Set axis bounds only when a specific view is needed.
 * Dense plots automatically use canvas. Use a heatmap to show aggregate density instead of individual points.
 */
export function ScatterChart<T extends object = Row>(props: ScatterChartProps<T>): ReactElement;
export function ScatterChart({
  data,
  x,
  y,
  size,
  group,
  name,
  xLabel,
  yLabel,
  xFormat: xFormatIn,
  format: formatIn,
  yFormat: yFormatIn,
  sizeFormat: sizeFormatIn,
  labelPoints = [],
  xRef,
  yRef,
  trend = false,
  zero = false,
  highlight,
  xDomain,
  yDomain,
  xScale,
  yScale,
  height = 320,
  ...frame
}: ScatterChartProps) {
  const xFormat = useFormat(xFormatIn);
  const yFormat = useFormat(formatIn ?? yFormatIn);
  const sizeFormat = useFormat(sizeFormatIn);
  const { points, issues, groups } = useMemo(() => {
    const issues: Issue[] = [];
    if (!Array.isArray(data) || !data.length)
      return {
        points: [] as Pt[],
        issues: [{ level: "error", message: "No data to display." }] as Issue[],
        groups: [] as string[],
      };
    const points: Pt[] = [];
    let missing = 0;
    let invalid = 0;
    let negSize = 0;
    data.forEach((row, i) => {
      const rx = readNum(row?.[x]);
      const ry = readNum(row?.[y]);
      const rs = size ? readNum(row?.[size]) : null;
      if (rx.state === "invalid" || ry.state === "invalid" || rs?.state === "invalid") return void invalid++;
      if (rx.value === null || ry.value === null) return void missing++;
      if (rs && rs.value !== null && rs.value < 0) return void negSize++;
      points.push({
        i,
        x: rx.value,
        y: ry.value,
        s: rs?.value ?? null,
        g: group ? String(row?.[group] ?? "") : "",
        n: name ? String(row?.[name] ?? `#${i + 1}`) : `#${i + 1}`,
      });
    });
    if (invalid)
      issues.push({
        level: "error",
        message: `${plural(invalid, "row")} ${agree(invalid, "have")} non-numeric x, y or size values.`,
      });
    if (negSize)
      issues.push({
        level: "error",
        message: `${plural(negSize, "row")} ${agree(negSize, "have")} a negative bubble size; area can't be negative.`,
      });
    if (missing)
      issues.push({
        level: "note",
        ...localizedIssue(
          `${plural(missing, "row")} without both x and y ${agree(missing, "are")} not drawn.`,
          `Lignes ignorées faute de valeur x ou y : ${missing}.`,
          `Zeilen ohne x- oder y-Wert wurden ausgelassen. Anzahl: ${missing}.`,
        ),
      });
    if (!points.length && !invalid)
      issues.push({ level: "error", message: "No complete (x, y) pairs to draw." });
    const groups = group ? [...new Set(points.map((p) => p.g))] : [];
    if (groups.length > 3)
      issues.push({
        level: "warning",
        ...localizedIssue(
          `${groups.length} groups: colours beyond three are hard to tell apart in a scatter. Consider small multiples.`,
          `Nombre de groupes : ${groups.length}. Les couleurs sont difficiles à distinguer au-delà de trois. Envisagez des petits multiples.`,
          `Anzahl der Gruppen: ${groups.length}. Mehr als drei Farben sind schwer zu unterscheiden. Verwenden Sie bei Bedarf kleine Mehrfachdiagramme.`,
        ),
      });
    return { points, issues, groups };
  }, [data, x, y, size, group, name]);

  const groupColors = useMemo(() => new Map(groups.slice(0, 8).map((g, i) => [g, tokens.series(i)])), [groups]);
  const colorOf = useCallback((g: string) => group ? groupColors.get(g) ?? tokens.context : tokens.series(0), [group, groupColors]);
  const legend: LegendItem[] = groups.map((g) => ({ key: g, label: g, color: colorOf(g), shape: "dot" }));
  // click a group in the legend to hide it; the axes and trend line refit to what is shown
  const toggle = useSeriesToggle(groups);
  const xLog = xScale === "log";
  const yLog = yScale === "log";
  const fixedX = validAxisDomain(xDomain, xLog);
  const fixedY = validAxisDomain(yDomain, yLog);
  const { shown, scalePoints, logOmitted, clipped } = useMemo(() => {
    const visible = toggle.hidden.size ? points.filter((p) => !toggle.hidden.has(p.g)) : points;
    const scalePoints = xLog || yLog ? visible.filter((p) => (!xLog || p.x > 0) && (!yLog || p.y > 0)) : visible;
    const shown = fixedX || fixedY ? scalePoints.filter((p) => !outsideAxis(p.x, fixedX) && !outsideAxis(p.y, fixedY)) : scalePoints;
    return { shown, scalePoints, logOmitted: visible.length - scalePoints.length, clipped: scalePoints.length - shown.length };
  }, [points, toggle.hidden, fixedX, fixedY, xLog, yLog]);
  const axisIssues: Issue[] = [];
  if ((xDomain && !fixedX) || (yDomain && !fixedY)) axisIssues.push({
    level: "warning", ...localizedIssue(
      "Use increasing, finite bounds for each axis. Log bounds must be positive.",
      "Utilisez des limites finies et croissantes sur chaque axe. Les limites logarithmiques doivent être positives.",
      "Verwenden Sie endliche, aufsteigende Grenzen auf jeder Achse. Logarithmische Grenzen müssen positiv sein.",
    ),
  });
  if (logOmitted) axisIssues.push({
    level: "warning", ...localizedIssue(
      `${plural(logOmitted, "point")} with a nonpositive log coordinate ${agree(logOmitted, "are")} left out of the plot.`,
      `Points ignorés car une coordonnée logarithmique n’est pas positive : ${logOmitted}.`,
      `Punkte mit einer nicht positiven Log-Koordinate wurden ausgelassen. Anzahl: ${logOmitted}.`,
    ),
  });
  if (clipped) axisIssues.push({
    level: "warning", ...localizedIssue(
      `${plural(clipped, "point")} outside the fixed axes ${clipped === 1 ? "is" : "are"} clipped.`,
      `Points tronqués hors des axes fixes : ${clipped}.`,
      `Punkte außerhalb der festen Achsen wurden abgeschnitten. Anzahl: ${clipped}.`,
    ),
  });
  let tableRows: Row[] | undefined;
  const table = {
    columns: [
      { key: "n", label: name ?? "Point" },
      ...(group ? [{ key: "g", label: group }] : []),
      {
        key: "x",
        label: xLabel ?? x,
        align: "right" as const,
        format: (v: unknown) => formatValue(v as number, xFormat, { context: "table" }),
      },
      {
        key: "y",
        label: yLabel ?? y,
        align: "right" as const,
        format: (v: unknown) => formatValue(v as number, yFormat, { context: "table" }),
      },
      ...(size
        ? [
            {
              key: "s",
              label: size,
              align: "right" as const,
              format: (v: unknown) => formatValue(v as number, sizeFormat, { context: "table" }),
            },
          ]
        : []),
    ],
    get rows() {
      return (tableRows ??= points.map((p) => ({ n: p.n, g: p.g, x: p.x, y: p.y, s: p.s })));
    },
  };
  const fit = trend ? linearFit(xLog || yLog
    ? shown.map((p) => ({ x: xLog ? Math.log10(p.x) : p.x, y: yLog ? Math.log10(p.y) : p.y }))
    : shown) : null;
  const summary = `Scatter plot of ${points.length} points, ${yLabel ?? y} against ${xLabel ?? x}.${
    fit ? ` Trend: correlation ${fit.r.toFixed(2)}.` : ""
  }${axisIssues.length ? " " + axisIssues.map((issue) => issue.message).join(" ") : ""} Use arrow keys to step through points.`;

  return (
    <ChartFrame issueFormat={yFormat ?? xFormat}
      {...frame}
      height={height}
      issues={axisIssues.length ? [...issues, ...axisIssues] : issues}
      table={table}
      summary={summary}
      legend={legend}
      legendHidden={toggle.hidden}
      onLegendToggle={groups.length > 1 ? toggle.toggle : undefined}
    >
      {({ width }) => (
        <ScatterPlot
          sourceRows={data}
          {...{
            width,
            height,
            points: shown,
            scalePoints,
            fixedX, fixedY, xLog, yLog,
            colorOf,
            xFormat,
            yFormat,
            sizeFormat,
            labelPoints,
            xRef,
            yRef,
            zero,
            fit,
            xLabel: xLabel ?? x,
            yLabel: yLabel ?? y,
            size,
            highlight,
          }}
        />
      )}
    </ChartFrame>
  );
}

export function linearFit(points: { x: number; y: number }[]) {
  const n = points.length;
  if (n < 3) return null;
  // Measure from the averages: squares of large x values (years, timestamps) would lose the differences.
  const mx = points.reduce((s, p) => s + p.x / n, 0);
  const my = points.reduce((s, p) => s + p.y / n, 0);
  let sxx = 0,
    sxy = 0,
    syy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r: syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy) };
}

function ScatterPlot(p: {
  width: number;
  height: number;
  points: Pt[];
  sourceRows: Row[];
  scalePoints: Pt[];
  fixedX?: [number | null, number | null];
  fixedY?: [number | null, number | null];
  xLog: boolean;
  yLog: boolean;
  colorOf: (g: string) => string;
  xFormat?: FormatInput;
  yFormat?: FormatInput;
  sizeFormat?: FormatInput;
  labelPoints: string[];
  xRef?: number;
  yRef?: number;
  zero: boolean;
  fit: { slope: number; intercept: number } | null;
  xLabel: string;
  yLabel: string;
  size?: string;
  highlight?: string[];
}) {
  const { width, height, points, scalePoints, fixedX, fixedY, xLog, yLog } = p;
  const clip = !!(fixedX || fixedY || xLog || yLog);
  // keyboard order: left to right
  const order = useMemo(
    () =>
      points.map((_, i) => i).sort((a, b) => points[a].x - points[b].x),
    [points],
  );
  const keys = useMemo(() => clip ? order.map((i) => points[i].i) : undefined, [clip, order, points]);
  const { active, setActive, keyProps } = useActiveIndex(points.length, {
    pointKeys: keys,
    describe: (i) => {
      const point = points[order[i]];
      return { ...(clip ? { label: point.n } : {}), row: p.sourceRows[point.i] };
    },
  });
  const activePt = active !== null ? points[order[active]] : null;

  const { xRef, yRef, xFormat, yFormat, zero, size, highlight, colorOf, labelPoints } = p;
  const clipId = useId();
  const geometry = useMemo(() => {
    const ys = scalePoints.map((d) => d.y).concat(yRef ?? []);
    const yd = yLog ? logDomain(ys, { domain: fixedY, ensureSpan: true }) : valueDomain(ys, {
      includeZero: zero, domain: fixedY, ensureSpan: !!fixedY, ticks: Math.max(3, Math.floor(height / 60)),
    });
    const fy = (yLog ? logTickFormatter : tickFormatter)(yFormat, yd.ticks);
    const left = Math.max(axisWidth(yd.ticks.map(fy)), 8);
    const right = width - 12;
    const top = 18;
    const bottom = height - 38;
    const xs = scalePoints.map((d) => d.x).concat(xRef ?? []);
    const xd = xLog ? logDomain(xs, { domain: fixedX, ensureSpan: true }) : valueDomain(xs, {
      includeZero: zero, domain: fixedX, ensureSpan: !!fixedX, ticks: Math.max(3, Math.floor((right - left) / 90)),
    });
    const fx = (xLog ? logTickFormatter : tickFormatter)(xFormat, xd.ticks);
    return {
      yd, fy, xd, fx, left, right, top, bottom,
      sx: (xLog ? logScale : linearScale)(xd.domain, [left, right]), sy: (yLog ? logScale : linearScale)(yd.domain, [bottom, top]),
    };
  }, [height, scalePoints, fixedX, fixedY, xLog, yLog, width, xFormat, xRef, yFormat, yRef, zero]);
  const { yd, fy, xd, fx, left, right, top, bottom, sx, sy } = geometry;
  const dense = points.length > 400;
  const big = points.length >= CANVAS_MIN;
  const radius = useMemo(() => {
    let max = 0;
    if (size) for (const point of points) max = Math.max(max, point.s ?? 0);
    return (d: Pt) => size && d.s !== null && max > 0 ? 3 + Math.sqrt(d.s / max) * 18 : dense ? 2.5 : 4;
  }, [dense, points, size]);
  const colorFor = useMemo(() => {
    const names = highlight && new Set(highlight);
    return (d: Pt) => names && !names.has(d.n) ? tokens.context : colorOf(d.g);
  }, [colorOf, highlight]);
  const drawOrder = useMemo(
    () => size ? points.map((_, i) => i).sort((a, b) => (points[b].s ?? 0) - (points[a].s ?? 0)) : null,
    [points, size],
  );
  const labeled = useMemo(() => labelPoints.length ? points.filter((d) => labelPoints.includes(d.n)) : [], [labelPoints, points]);

  const rank = useMemo(() => {
    const r = new Int32Array(order.length);
    order.forEach((k, i) => { r[k] = i; });
    return r;
  }, [order]);

  // Share the projected coordinates between canvas drawing and the hover lookup.
  const projected = useMemo(() => {
    if (points.length < 2000) return null;
    const xs = new Float32Array(points.length);
    const ys = new Float32Array(points.length);
    const cols = Math.max(1, Math.ceil(width / CELL) + 1);
    const cells = new Map<number, number[]>();
    const bucket = (x: number, y: number) => Math.floor(y / CELL) * cols + Math.floor(x / CELL);
    points.forEach((d, k) => {
      xs[k] = sx(d.x);
      ys[k] = sy(d.y);
      const key = bucket(xs[k], ys[k]);
      const list = cells.get(key);
      if (list) list.push(k);
      else cells.set(key, [k]);
    });
    return { xs, ys, cells, cols, bucket };
  }, [points, sx, sy, width]);

  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvasUnavailable, setCanvasUnavailable] = useState(false);
  const [theme, setTheme] = useState(0);
  useLayoutEffect(() => {
    if (!big || typeof MutationObserver === "undefined") return;
    const bump = () => setTheme((revision) => revision + 1);
    const observer = new MutationObserver(bump);
    for (let ancestor = svgRef.current?.parentElement; ancestor; ancestor = ancestor.parentElement) {
      observer.observe(ancestor, { attributes: true, attributeFilter: ["class", "data-mode", "data-theme", "style"] });
    }
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    query?.addEventListener?.("change", bump);
    return () => {
      observer.disconnect();
      query?.removeEventListener?.("change", bump);
    };
  }, [big]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!big || !projected || !svgRef.current || !canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      // If the canvas cannot be created, the SVG layer still shows the data.
    }
    if (!ctx) {
      setCanvasUnavailable(true);
      return;
    }
    const styles = getComputedStyle(svgRef.current);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (clip) {
      ctx.beginPath();
      ctx.rect(left * dpr, top * dpr, (right - left) * dpr, (bottom - top) * dpr);
      ctx.clip();
    }
    const stamps = new Map<string, HTMLCanvasElement>();
    const colors = new Map<string, string>();
    const stampFor = (color: string, r: number, crowded: boolean) => {
      const snapped = Math.round(r * 4) / 4;
      const key = color + "|" + snapped + "|" + crowded;
      let stamp = stamps.get(key);
      if (stamp) return stamp;
      stamp = document.createElement("canvas");
      stamp.width = stamp.height = Math.ceil((snapped * 2 + 2) * dpr);
      const mark = stamp.getContext("2d")!;
      const center = stamp.width / 2;
      if (!colors.has(color)) {
        const name = /^var\((--[\w-]+)\)/.exec(color)?.[1];
        colors.set(color, name ? styles.getPropertyValue(name).trim() || "#888" : color);
      }
      mark.beginPath();
      mark.arc(center, center, snapped * dpr, 0, Math.PI * 2);
      mark.globalAlpha = crowded ? 0.28 : size ? 0.7 : 0.6;
      mark.fillStyle = colors.get(color)!;
      mark.fill();
      if (size || !crowded) {
        mark.globalAlpha = crowded ? 0.5 : 1;
        mark.strokeStyle = styles.getPropertyValue("--clui-surface").trim();
        mark.lineWidth = 0.5 * dpr;
        mark.stroke();
      }
      stamps.set(key, stamp);
      return stamp;
    };
    for (let j = 0; j < points.length; j++) {
      const k = drawOrder?.[j] ?? j;
      const x = projected.xs[k];
      const y = projected.ys[k];
      const crowded = (projected.cells.get(projected.bucket(x, y))?.length ?? 0) > 24;
      const mark = stampFor(colorFor(points[k]), radius(points[k]), crowded);
      ctx.drawImage(mark, Math.round(x * dpr - mark.width / 2), Math.round(y * dpr - mark.height / 2));
    }
  }, [big, clip, top, bottom, left, right, colorFor, drawOrder, height, points, projected, radius, size, theme, width]);

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const { x: mx, y: my } = localPoint(e);
    const px = mx + left;
    const py = my + top;
    let best = -1;
    let bd = HIT_RADIUS * HIT_RADIUS;
    const test = (k: number) => {
      const dx = (projected?.xs[k] ?? sx(points[k].x)) - px;
      const dy = (projected?.ys[k] ?? sy(points[k].y)) - py;
      const dist = dx * dx + dy * dy;
      if (dist < bd) {
        bd = dist;
        best = k;
      }
    };
    if (projected) {
      const cx = Math.floor(px / CELL);
      const cy = Math.floor(py / CELL);
      for (let x = Math.max(0, cx - 2); x <= Math.min(projected.cols - 1, cx + 2); x++) {
        for (let y = Math.max(0, cy - 2); y <= cy + 2; y++) {
          const dx = Math.max(x * CELL - px, 0, px - (x + 1) * CELL);
          const dy = Math.max(y * CELL - py, 0, py - (y + 1) * CELL);
          if (dx * dx + dy * dy <= bd) projected.cells.get(y * projected.cols + x)?.forEach(test);
        }
      }
    } else points.forEach((_, k) => test(k));
    setActive(best >= 0 ? rank[best] : null);
  };

  const onCanvas = big && !canvasUnavailable;
  const fitY = (x: number) => {
    const value = p.fit!.intercept + p.fit!.slope * (xLog ? Math.log10(x) : x);
    return sy(yLog ? 10 ** value : value);
  };
  const plotClip = clip ? `url(#${clipId})` : undefined;
  const grid = (
    <>
      <YGrid ticks={yd.ticks} y={sy} x0={left} x1={right} format={fy} />
      <XGrid ticks={xd.ticks} x={sx} y0={top} y1={bottom} format={fx} />
    </>
  );

  return (
    <>
      {onCanvas && (
        <>
          {/* Behind the canvas, so grid lines never cross the points. */}
          <svg width={width} height={height} aria-hidden style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            {grid}
          </svg>
          <canvas ref={canvasRef} data-clui-scatter-canvas aria-hidden
            style={{ position: "absolute", left: 0, top: 0, width, height, pointerEvents: "none" }} />
        </>
      )}
      <svg
        ref={svgRef}
        style={big ? { position: "relative" } : undefined}
        width={width}
        height={height}
        role="group"
        aria-roledescription="chart"
        aria-label="Scatter plot. Use arrow keys to step through points."
        {...keyProps}
      >
        {!onCanvas && grid}
        <text x={left} y={10} className="clui-annot" aria-hidden>
          {p.yLabel} ↑
        </text>
        <text x={right} y={height - 4} textAnchor="end" className="clui-annot" aria-hidden>
          {p.xLabel} →
        </text>
        {clip && <defs><clipPath id={clipId}><rect x={left} y={top} width={right - left} height={bottom - top} /></clipPath></defs>}
        {p.xRef !== undefined && (!xLog || p.xRef > 0) && !outsideAxis(p.xRef, fixedX) && (
          <line
            x1={sx(p.xRef)}
            x2={sx(p.xRef)}
            y1={top}
            y2={bottom}
            style={{ stroke: "var(--clui-ink-2)" }}
            strokeDasharray="4 3"
          />
        )}
        {p.yRef !== undefined && (!yLog || p.yRef > 0) && !outsideAxis(p.yRef, fixedY) && (
          <line
            x1={left}
            x2={right}
            y1={sy(p.yRef)}
            y2={sy(p.yRef)}
            style={{ stroke: "var(--clui-ink-2)" }}
            strokeDasharray="4 3"
          />
        )}
        {p.fit && (
          <line
            x1={sx(xd.domain[0])}
            x2={sx(xd.domain[1])}
            y1={fitY(xd.domain[0])}
            y2={fitY(xd.domain[1])}
            style={{ stroke: "var(--clui-ink-2)" }}
            strokeWidth={1.25}
            clipPath={plotClip ?? "none"}
          />
        )}
        {!onCanvas && (
          <g clipPath={plotClip}>
            {(drawOrder ? drawOrder.map((i) => points[i]) : points).map((d) => {
                const c = colorFor(d);
                return (
                  <circle
                    key={d.i}
                    cx={sx(d.x)}
                    cy={sy(d.y)}
                    r={radius(d)}
                    style={{
                      fill: c,
                      stroke: "var(--clui-surface)",
                      fillOpacity: p.size ? 0.7 : dense ? 0.6 : 0.9,
                    }}
                    strokeWidth={dense ? 0.5 : 1.5}
                  />
                );
              })}
          </g>
        )}
        {labeled.map((d) => {
            const lx = sx(d.x) + radius(d) + 4;
            const flip = lx + textWidth(d.n, AXIS_FONT) > right;
            return (
              <text
                key={`l${d.i}`}
                x={flip ? sx(d.x) - radius(d) - 4 : lx}
                y={sy(d.y)}
                dy="0.32em"
                textAnchor={flip ? "end" : "start"}
                className="clui-label clui-halo"
              >
                {d.n}
              </text>
            );
          })}
        {activePt && (
          <circle clipPath={plotClip}
            cx={sx(activePt.x)}
            cy={sy(activePt.y)}
            r={radius(activePt) + 3}
            fill="none"
            style={{ stroke: "var(--clui-ink)" }}
            strokeWidth={1.5}
          />
        )}
        <rect
          x={left}
          y={top}
          width={Math.max(0, right - left)}
          height={Math.max(0, bottom - top)}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={(e) => { if (!clip || e.pointerType !== "touch") setActive(null); }}
        />
      </svg>
      {activePt && (
        <ChartTooltip row={p.sourceRows[activePt.i]}
          x={sx(activePt.x)}
          y={sy(activePt.y)}
          width={width}
          height={height}
          data={{
            title: activePt.n,
            rows: [
              ...(activePt.g
                ? [{ label: "Group", value: activePt.g, color: p.colorOf(activePt.g), shape: "dot" as const }]
                : []),
              { label: p.xLabel, value: formatValue(activePt.x, p.xFormat, { context: "tooltip" }) },
              { label: p.yLabel, value: formatValue(activePt.y, p.yFormat, { context: "tooltip" }) },
              ...(p.size && activePt.s !== null
                ? [{ label: p.size, value: formatValue(activePt.s, p.sizeFormat, { context: "tooltip" }) }]
                : []),
            ],
          }}
        />
      )}
    </>
  );
}
