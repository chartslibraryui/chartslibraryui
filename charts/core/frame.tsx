"use client";
// core/frame.tsx · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import {
  Component,
  createContext,
  useContext,
  useCallback,
  useId,
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ErrorInfo,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { hasError, issueMessage, issuePrefix, toCSV, type Issue, type Row } from "./data";
import { downloadChart } from "./export";
import type { FormatInput } from "./format";
import { useLocale } from "./provider";
import { ChartScope, DEFAULT_WORDS, useWords, useSelectHandler, useSyncId, type ChartWords, type ChartSelectEvent } from "./words";

export { ChartWordsProvider, DEFAULT_WORDS, useWords, type ChartWords, type ChartSelectEvent } from "./words";

// ---------- size ----------

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Width of an element, tracked with ResizeObserver. Falls back to `fallback` where ResizeObserver is missing. */
export function useWidth<T extends HTMLElement>(fixed?: number, fallback = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fixed ?? 0);
  useIsoLayoutEffect(() => {
    if (fixed) return setWidth(fixed);
    const el = ref.current;
    if (!el) return;
    if (typeof ResizeObserver === "undefined") return setWidth(el.clientWidth || fallback);
    const measure = () => setWidth(Math.floor(el.clientWidth || el.getBoundingClientRect().width || 0));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixed, fallback]);
  return [ref, width] as const;
}

// ---------- legend ----------

export type KeyShape = "line" | "dash" | "square" | "dot" | "ring" | "band";

export interface LegendItem {
  key: string;
  label: string;
  color: string;
  shape?: KeyShape;
  /** Custom swatch background (pattern fills), drawn instead of the plain colour. */
  swatch?: CSSProperties;
  /** A reference entry (e.g. "Chance", "Other cohorts") that can't be hidden from the legend. */
  fixed?: boolean;
}

export function KeySwatch({ color, shape = "square", swatch }: { color: string; shape?: KeyShape; swatch?: CSSProperties }) {
  const s: CSSProperties = swatch ?? { background: color };
  if (shape === "line") return <span className="clui-key clui-key-line" style={s} aria-hidden />;
  if (shape === "dash")
    return (
      <span
        className="clui-key clui-key-line"
        style={{ background: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)` }}
        aria-hidden
      />
    );
  if (shape === "dot") return <span className="clui-key clui-key-dot" style={s} aria-hidden />;
  if (shape === "ring") return <span className="clui-key clui-key-ring" style={{ borderColor: color }} aria-hidden />;
  if (shape === "band") return <span className="clui-key clui-key-band" style={s} aria-hidden />;
  return <span className="clui-key" style={s} aria-hidden />;
}

export function Legend({
  items,
  hidden,
  onToggle,
  onHover,
}: {
  items: LegendItem[];
  hidden?: Set<string>;
  onToggle?: (key: string) => void;
  onHover?: (key: string | null) => void;
}) {
  const L = useWords();
  if (!items.length) return null;
  return (
    <ul className="clui-legend" aria-label={L.legend}>
      {items.map((it) => {
        const off = hidden?.has(it.key);
        const content = (
          <>
            <KeySwatch color={it.color} shape={it.shape} swatch={it.swatch} />
            <span>{it.label}</span>
          </>
        );
        return (
          <li key={it.key} onPointerEnter={() => onHover?.(it.key)} onPointerLeave={() => onHover?.(null)}>
            {onToggle && !it.fixed ? (
              <button
                type="button"
                className="clui-legend-btn"
                aria-pressed={!off}
                data-off={off || undefined}
                onClick={() => onToggle(it.key)}
                onFocus={() => onHover?.(it.key)}
                onBlur={() => onHover?.(null)}
                title={`${off ? L.show : L.hide} ${it.label}`}
              >
                {content}
              </button>
            ) : (
              <span className="clui-legend-item">{content}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Legend state: hidden series and the hovered (highlighted) series. Colours never change when toggling. */
export function useSeriesToggle(keys: string[]) {
  const sig = keys.join("\u0000");
  const [off, setHidden] = useState<Set<string>>(() => new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const toggle = useCallback(
    (key: string) =>
      setHidden((prev) => {
        const next = new Set([...prev].filter((k) => keys.includes(k)));
        if (next.has(key)) next.delete(key);
        else if (keys.length - next.size > 1) next.add(key); // always keep one series visible
        return next;
      }),
    [sig], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // Series can change after one was hidden: forget names that are gone, and never hide every series.
  const hidden = useMemo(() => {
    const known = [...off].filter((k) => keys.includes(k));
    return new Set(known.length < keys.length ? known : []);
  }, [off, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return { hidden, toggle, focus, setFocus };
}

// ---------- tooltip ----------

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  shape?: KeyShape;
  strong?: boolean;
  note?: string;
}

export interface TooltipData {
  title?: string;
  rows: TooltipRow[];
  footer?: string;
}

/**
 * Return content to replace the visual tooltip, { append: content } to extend it, or undefined
 * for the built-in content. Strings render as text. The built-in screen-reader readout is preserved.
 */
export type TooltipRenderer<T = Row> = (
  point: { data: Readonly<TooltipData>; row: T | undefined },
) => ReactNode | { append: ReactNode };

const TooltipRendererContext = createContext<TooltipRenderer | undefined>(undefined);

/** Charts with built-in labels can use the shared tooltip when a renderer is provided. */
export function useCustomTooltip() {
  return typeof useContext(TooltipRendererContext) === "function";
}

// ---------- screen-reader announcements ----------

/**
 * One visually hidden live region for the page, created when the first chart mounts. A live region that is
 * inserted together with its text is often not read by NVDA or JAWS, so readouts go into this one, which
 * already exists by the time a user presses an arrow key.
 */
function liveRegion(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  let el = document.getElementById("clui-live");
  if (!el) {
    el = document.createElement("div");
    el.id = "clui-live";
    el.className = "clui-sr";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-atomic", "true");
    document.body.appendChild(el);
  }
  return el;
}

/** Update the shared polite live region when the reader takes an action. */
export function announceChart(text: string) {
  const live = liveRegion();
  if (live) live.textContent = text;
}

/** The tooltip as one sentence: "Feb ’24: MRR $460K, Plan $437K". */
export function tooltipText(data: TooltipData): string {
  const rows = data.rows.map((r) => [r.label, r.value].filter(Boolean).join(" ") + (r.note ? ` ${r.note}` : "")).join(", ");
  return [data.title ? `${data.title}:` : "", rows, data.footer ?? ""].filter(Boolean).join(" ").trim();
}

/** Tooltip positioned inside the plot. Flips to the left of the pointer on the right half. */
export function ChartTooltip({
  x,
  y,
  width,
  height,
  data,
  row,
  announcementKey,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  data: TooltipData | null;
  row?: object;
  /** Keep a live point quiet while its value changes under the same keyboard position. */
  announcementKey?: unknown;
}) {
  const renderTooltip = useContext(TooltipRendererContext);
  const ref = useRef<HTMLDivElement>(null);
  const text = data ? tooltipText(data) : "";
  const content = data && typeof renderTooltip === "function" ? renderTooltip({ data, row: row as Row | undefined }) : undefined;
  const extension = content !== null && typeof content === "object" && "append" in content;
  const custom = content !== undefined && content !== null && content !== false;
  useIsoLayoutEffect(() => {
    const tip = ref.current;
    const plot = tip?.parentElement;
    if (!tip || !plot || !custom) return;
    tip.style.translate = "";
    const box = tip.getBoundingClientRect();
    const bounds = plot.getBoundingClientRect();
    const dx = Math.max(bounds.left + 4 - box.left, Math.min(0, bounds.right - 4 - box.right));
    const dy = Math.max(bounds.top + 4 - box.top, Math.min(0, bounds.bottom - 4 - box.bottom));
    tip.style.translate = dx + "px " + dy + "px";
  });
  const announced = useRef<unknown>(undefined);
  // Announce only while the chart has keyboard focus, so hovering with a mouse stays quiet.
  useEffect(() => {
    const fig = ref.current?.closest("figure");
    if (!text || !fig || !fig.contains(document.activeElement)) return;
    if (announcementKey !== undefined && Object.is(announced.current, announcementKey)) return;
    announced.current = announcementKey;
    announceChart(text);
  }, [text, announcementKey]);
  if (!data) return null;
  const flip = x > width * 0.55;
  const top = Math.max(8, Math.min(height - 8, y));
  const style: CSSProperties = {
    ...(custom ? { maxWidth: Math.max(0, Math.min(280, width - 18)), minWidth: Math.max(0, Math.min(140, width - 18)), overflowWrap: "anywhere" } : {}),
    left: x,
    top,
    transform: `translate(${flip ? "calc(-100% - 14px)" : "14px"}, ${top > height * 0.6 ? "-100%" : top < height * 0.3 ? "0" : "-50%"})`,
  };
  return (
    <div ref={ref} className="clui-tooltip" style={style} aria-hidden="true"
      hidden={content === null || content === false} data-export={custom || undefined}>
      {content === undefined || extension
        ? <><DefaultTooltipContent data={data} />{extension ? content.append : null}</>
        : content}
    </div>
  );
}

function DefaultTooltipContent({ data }: { data: TooltipData }) {
  return (
    <>
      {data.title && <div className="clui-tooltip-title">{data.title}</div>}
      {data.rows.length > 0 && (
        <table>
          <tbody>
            {data.rows.map((r, i) => (
              <tr key={i} data-strong={r.strong || undefined}>
                <td className="clui-tooltip-label">
                  {r.color && <KeySwatch color={r.color} shape={r.shape} />}
                  <span>{r.label}</span>
                </td>
                <td className="clui-tooltip-value">
                  {r.value}
                  {r.note && <span className="clui-tooltip-note"> {r.note}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data.footer && <div className="clui-tooltip-footer">{data.footer}</div>}
    </>
  );
}

/** Pointer position relative to the element that received the event. */
export function localPoint(e: PointerEvent<Element>) {
  const rect = (e.currentTarget as Element).getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

// ---------- hover sync ----------

interface SyncMessage {
  source: symbol;
  index: number | null;
  label?: string;
}
const syncGroups = new Map<string, Set<(m: SyncMessage) => void>>();

function syncSubscribe(id: string, fn: (m: SyncMessage) => void) {
  let group = syncGroups.get(id);
  if (!group) syncGroups.set(id, (group = new Set()));
  group.add(fn);
  return () => {
    group!.delete(fn);
    if (!group!.size) syncGroups.delete(id);
  };
}

function syncSend(id: string, m: SyncMessage) {
  syncGroups.get(id)?.forEach((fn) => fn(m));
}

/**
 * The active (hovered or keyboard-focused) item. Spread `keyProps` on the focusable SVG: arrow keys move,
 * Home/End jump, Escape clears.
 */
export function useActiveIndex(
  count: number,
  opts: {
    columns?: number;
    /** What a click on mark i reports to the chart's onSelect (label and data row). */
    describe?: (i: number) => Omit<ChartSelectEvent<object>, "index"> & { index?: number };
    /** Text a screen reader hears when the keyboard moves to item i, for charts that show no ChartTooltip. */
    announce?: (i: number) => string;
    /** Preserve active points by their category or timestamp as earlier rows drop out. */
    pointKeys?: readonly unknown[];
    /** A chart may handle Escape before clearing the active point. */
    onEscape?: () => boolean;
    /** When supplied, only these marks are actionable. */
    canSelect?: (i: number) => boolean;
  } = {},
) {
  const [selection, setLocal] = useState<{ index: number; key: unknown } | null>(null);
  const { pointKeys } = opts;
  let index = selection?.index ?? -1;
  if (selection && pointKeys && !Object.is(pointKeys[index], selection.key)) index = pointKeys.indexOf(selection.key);
  const active = index >= 0 && index < count ? index : null;
  if (selection && active === null) setLocal(null);
  const onSelect = useSelectHandler();
  const cols = opts.columns;
  const customTooltip = useCustomTooltip();
  // hover sync: charts with the same syncId follow each other, matched by label (e.g. the same month), else index
  const syncId = useSyncId();
  const [me] = useState(() => Symbol("chart"));
  const live = useRef({ count, describe: opts.describe, pointKeys });
  useIsoLayoutEffect(() => {
    live.current = { count, describe: opts.describe, pointKeys };
  });
  const choose = useCallback((i: number | null) => {
    const key = i === null ? undefined : live.current.pointKeys?.[i];
    setLocal((previous) => i === null ? null : previous?.index === i && Object.is(previous.key, key) ? previous : { index: i, key });
  }, []);
  const setActive = useCallback(
    (i: number | null) => {
      choose(i);
      if (syncId) syncSend(syncId, { source: me, index: i, label: i === null ? undefined : live.current.describe?.(i)?.label });
    },
    [syncId, me, choose],
  );
  useEffect(() => {
    if (!syncId) return;
    return syncSubscribe(syncId, (m) => {
      if (m.source === me) return;
      const { count: n, describe } = live.current;
      if (m.index === null) return choose(null);
      let j = m.index;
      if (m.label !== undefined && describe) {
        j = -1;
        for (let k = 0; k < n; k++)
          if (describe(k)?.label === m.label) {
            j = k;
            break;
          }
      }
      choose(j >= 0 && j < n ? j : null);
    });
  }, [syncId, me, choose]);
  const select = (i: number | null) => {
    if (!onSelect || i === null || i < 0 || i >= count || opts.canSelect?.(i) === false) return;
    onSelect({ index: i, ...opts.describe?.(i) } as ChartSelectEvent);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && opts.onEscape?.()) {
      e.preventDefault();
      setActive(null);
      return;
    }
    if (!count) return;
    if ((e.key === "Enter" || e.key === " ") && onSelect && active !== null) {
      e.preventDefault();
      select(active);
      if (opts.canSelect?.(active)) setActive(null);
      return;
    }
    const cur = active ?? -1;
    let next: number | null = cur;
    switch (e.key) {
      case "ArrowRight":
        next = Math.min(count - 1, cur + 1);
        break;
      case "ArrowLeft":
        next = Math.max(0, cur < 0 ? 0 : cur - 1);
        break;
      case "ArrowDown":
        next = cols ? Math.min(count - 1, cur < 0 ? 0 : cur + cols) : Math.min(count - 1, cur + 1);
        break;
      case "ArrowUp":
        next = cols ? Math.max(0, cur - cols) : Math.max(0, cur < 0 ? 0 : cur - 1);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      case "Escape":
        next = null;
        break;
      default:
        return;
    }
    e.preventDefault();
    setActive(next);
    if (next !== null && opts.announce) {
      const live = liveRegion();
      if (live) live.textContent = opts.announce(next);
    }
  };
  const keyProps = {
    tabIndex: 0,
    onKeyDown,
    onBlur: (e: FocusEvent<Element>) => {
      const next = e.relatedTarget;
      if (customTooltip && next?.matches("[data-clui-image-export]") &&
        next.closest("figure") === e.currentTarget.closest("figure")) return;
      setActive(null);
    },
    onClick: onSelect ? () => select(active) : undefined,
    "data-selectable": onSelect && (!opts.canSelect || (active !== null && opts.canSelect(active))) ? "" : undefined,
  };
  return { active, setActive, selectIndex: select, keyProps };
}

// ---------- table ----------

export interface TableColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  /** Display formatter. The raw value is used for CSV. */
  format?: (value: unknown, row: Row) => string;
}

export interface TableData {
  columns: TableColumn[];
  rows: Row[];
  caption?: string;
}

/** The table view renders at most this many rows; the CSV download keeps them all. 100k <tr> would freeze the page. */
export const TABLE_VIEW_LIMIT = 1000;

export function DataTable({ table, maxHeight }: { table: TableData; maxHeight?: number }) {
  const L = useWords();
  const total = table.rows.length;
  const rows = total > TABLE_VIEW_LIMIT ? table.rows.slice(0, TABLE_VIEW_LIMIT) : table.rows;
  return (
    <div className="clui-table-wrap" style={maxHeight ? { maxHeight } : undefined} tabIndex={0} role="region" aria-label={table.caption ?? L.dataTable}>
      <table className="clui-table">
        {table.caption && <caption className="clui-sr">{table.caption}</caption>}
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c.key} scope="col" data-align={c.align ?? "left"}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {table.columns.map((c, j) => {
                const v = row[c.key];
                const text = c.format ? c.format(v, row) : v === null || v === undefined ? "–" : String(v);
                return j === 0 ? (
                  <th key={c.key} scope="row" data-align={c.align ?? "left"}>
                    {text}
                  </th>
                ) : (
                  <td key={c.key} data-align={c.align ?? "left"}>
                    {text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {total > rows.length && (
          <tfoot>
            <tr>
              <td colSpan={table.columns.length} className="clui-table-more">
                {L.tableTruncated.replace("{shown}", rows.length.toLocaleString()).replace("{total}", total.toLocaleString())}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function downloadCSV(table: TableData, filename = "chart-data.csv") {
  const csv = toCSV(table.columns, table.rows);
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- messages ----------

export function ChartMessage({ issues, height, empty: emptyText = "No data", title }: { issues: Issue[]; height: number; empty?: ReactNode; title?: string }) {
  const L = useWords();
  const errors = issues.filter((i) => i.level === "error");
  const empty = errors.length === 1 && errors[0].message === "No data to display.";
  return (
    <div className="clui-message" style={{ minHeight: height }} role={empty ? "status" : "alert"} data-kind={empty ? "empty" : "error"}>
      <div className="clui-message-title">{empty ? emptyText : (title ?? L.cannotDraw)}</div>
      {!empty && (
        <ul>
          {errors.slice(0, 4).map((e, i) => (
            <li key={i}>{e.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Placeholder of the chart's size while its data loads (the `loading` prop). */
export function ChartSkeleton({ height, label = "Loading…" }: { height: number; label?: string }) {
  const bars = [0.55, 0.8, 0.45, 0.95, 0.7, 0.6, 0.85, 0.5];
  return (
    <div className="clui-skeleton" style={{ height: height || 120 }} role="status" aria-live="polite" aria-busy="true">
      <span className="clui-sr">{label}</span>
      {bars.map((h, i) => (
        <span key={i} className="clui-skeleton-bar" style={{ height: `${h * 100}%` }} aria-hidden />
      ))}
    </div>
  );
}

class ChartBoundary extends Component<{ height: number; failedLabel: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    if (typeof console !== "undefined") console.error("[chart] render failed", error, info.componentStack);
  }
  componentDidUpdate(previous: Readonly<typeof this.props>) {
    if (this.state.error && previous.children !== this.props.children) this.setState({ error: null });
  }
  render() {
    if (this.state.error)
      return (
        <ChartMessage
          height={this.props.height}
          issues={[{ level: "error", message: `${this.props.failedLabel}: ${this.state.error.message}` }]}
        />
      );
    return this.props.children;
  }
}

// ---------- frame ----------

export type ChartMode = "light" | "dark" | "auto";

/**
 * Props every chart shares. `T` is the type of your data rows, so `onSelect` hands back a typed `row`.
 */
export interface FrameProps<T = Row> {
  /** The takeaway, e.g. "Revenue passed plan in Q3". */
  title?: ReactNode;
  /** Your own screen-reader summary, used instead of the generated one (which is in English): use it to translate or to state the takeaway. */
  description?: string;
  /** What is measured: metric, unit, basis, period. */
  subtitle?: ReactNode;
  /** Data source, shown in the footer. */
  source?: ReactNode;
  /** Extra footnote text. */
  footnote?: ReactNode;
  /**
   * Height of the plot area in px. Leave it out on charts with one row per item (horizontal and diverging bars,
   * lollipop, dumbbell, bullet, Gantt, heatmaps…): they size themselves from the number of rows. Other charts
   * default to about 280–320px. 0 lets the content set its own height.
   */
  height?: number;
  /** Fixed width in px. Defaults to the container width. */
  width?: number;
  /** Light/dark override. By default the chart follows `.dark` / `[data-theme="dark"]` on an ancestor. */
  mode?: ChartMode;
  /** Show the table/CSV toolbar. */
  toolbar?: boolean;
  /**
   * Data notes under the chart (missing values, duplicates, capped outliers). true (default) shows all; "warnings"
   * keeps only the "Check:" warnings and drops plain notes; false hides them all.
   */
  showNotes?: boolean | "warnings";
  /** Data is on its way: show a placeholder of the same size instead of the chart. */
  loading?: boolean;
  /** What to show when there is no data (default "No data", translated by `words.noData`). */
  empty?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Heading element for the title. */
  titleAs?: "h2" | "h3" | "h4" | "div";
  /** Translate the words the chart draws itself ("Total", "Forecast", "Table"…). See ChartWordsProvider. */
  words?: Partial<ChartWords>;
  /** Called when someone clicks a mark (or presses Enter on it): its index, label and original data row when the mark has one (typed like `data`). */
  onSelect?: (e: ChartSelectEvent<T>) => void;
  /**
   * Charts with the same syncId share their hover: point at March in one, every chart in the group shows March
   * (matched by label, else by position). Use it on a dashboard row of charts over the same periods.
   */
  syncId?: string;
  /** Replace the visual tooltip or return { append: content } to extend it. */
  renderTooltip?: TooltipRenderer<T>;
}

export interface Crumb {
  label: string;
  /** Go back to this level. Leave out on the current (last) level. */
  onClick?: () => void;
}

export interface ChartFrameProps extends FrameProps {
  /** Format supplied by the plot so notes use the same locale as its labels. */
  issueFormat?: FormatInput;
  legend?: LegendItem[];
  legendHidden?: Set<string>;
  onLegendToggle?: (key: string) => void;
  onLegendHover?: (key: string | null) => void;
  issues?: Issue[];
  table?: TableData;
  /** Screen-reader summary of what the chart shows. */
  summary: string;
  /** Name used for the CSV file. */
  csvName?: string;
  /** Minimum width before the plot scrolls horizontally instead of compressing further. */
  minWidth?: number;
  /** Start in table view. */
  defaultView?: "chart" | "table";
  /** Drilldown path shown above the plot ("All › Europe › France"); each earlier level is a button back. */
  crumbs?: Crumb[];
  /** Optional action for the adjacent Back button. */
  drillBack?: () => void;
  children: (size: { width: number; height: number }) => ReactNode;
}

export function ChartFrame(props: ChartFrameProps) {
  const parentTooltip = useContext(TooltipRendererContext);
  return (
    <ChartScope labels={props.words} onSelect={props.onSelect} syncId={props.syncId}>
      <TooltipRendererContext.Provider value={props.renderTooltip ?? parentTooltip}>
        <FrameBody {...props} />
      </TooltipRendererContext.Provider>
    </ChartScope>
  );
}

function FrameBody(props: ChartFrameProps) {
  const L = useWords();
  const locale = useLocale(props.issueFormat);
  const {
    title,
    subtitle,
    source,
    footnote,
    height = 280,
    width: fixedWidth,
    mode,
    toolbar = true,
    showNotes = true,
    loading = false,
    empty,
    className,
    style,
    titleAs: TitleTag = "h3",
    legend,
    legendHidden,
    onLegendToggle,
    onLegendHover,
    issues = [],
    table,
    summary,
    description,
    csvName,
    minWidth = 0,
    defaultView = "chart",
    crumbs,
    drillBack,
    children,
  } = props;
  const figRef = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const fileName = csvName?.replace(/\.csv$/i, "") ?? (typeof title === "string" ? slug(title) : "chart");
  const exportImage = async (kind: "png" | "svg") => {
    if (!figRef.current || busy) return;
    setBusy(true);
    try {
      await downloadChart(figRef.current, kind, fileName);
    } catch (err) {
      if (typeof console !== "undefined") console.error("[chart] image export failed", err);
    } finally {
      setBusy(false);
    }
  };
  const [ref, measured] = useWidth<HTMLDivElement>(fixedWidth);
  const [view, setView] = useState<"chart" | "table">(defaultView);
  const id = useId();
  const failed = !loading && hasError(issues);
  const notes = loading || !showNotes ? [] : issues.filter((i) => (showNotes === "warnings" ? i.level === "warning" : i.level !== "error"));
  const plotWidth = Math.max(measured, minWidth);
  useEffect(() => {
    liveRegion();
  }, []);
  // The focusable plot is drawn by each chart; point its description at this figure's summary so a screen
  // reader announces the summary (not only "Chart. Use arrow keys") when keyboard focus lands on the plot.
  useIsoLayoutEffect(() => {
    const plot = figRef.current?.querySelector<HTMLElement | SVGElement>('svg[tabindex="0"], [data-clui-plot]');
    if (plot && plot.getAttribute("aria-describedby") !== `${id}-s`) plot.setAttribute("aria-describedby", `${id}-s`);
  });

  return (
    <figure
      ref={figRef}
      className={["clui", className].filter(Boolean).join(" ")}
      data-mode={mode}
      style={{ ...(fixedWidth ? { width: fixedWidth } : null), ...style }}
      aria-labelledby={title ? `${id}-t` : undefined}
      aria-describedby={`${id}-s`}
    >
      {(title || subtitle || (toolbar && !failed && !loading)) && (
        <div className="clui-head">
          <div className="clui-head-text">
            {title && (
              <TitleTag className="clui-title" id={`${id}-t`}>
                {title}
              </TitleTag>
            )}
            {subtitle && <p className="clui-subtitle">{subtitle}</p>}
          </div>
          {toolbar && !failed && !loading && (
            <div className="clui-toolbar">
              {table && (
                <>
                  <button
                    type="button"
                    className="clui-tool"
                    aria-pressed={view === "table"}
                    onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
                  >
                    {view === "chart" ? L.table : L.chart}
                  </button>
                  <button
                    type="button"
                    className="clui-tool"
                    onClick={() => downloadCSV(table, csvName ?? (typeof title === "string" ? slug(title) : "chart-data") + ".csv")}
                    aria-label={L.downloadCsv}
                  >
                    {L.csv}
                  </button>
                </>
              )}
              <button type="button" className="clui-tool" onClick={() => exportImage("png")} aria-label={L.downloadPng} data-clui-image-export disabled={busy}>
                {L.png}
              </button>
              <button type="button" className="clui-tool" onClick={() => exportImage("svg")} aria-label={L.downloadSvg} data-clui-image-export disabled={busy}>
                {L.svg}
              </button>
            </div>
          )}
        </div>
      )}
      {crumbs && crumbs.length > 1 && (
        <nav className="clui-crumbs" aria-label={L.drilldown}>
          {drillBack && (
            <button type="button" className="clui-crumb-btn" onClick={() => {
              drillBack();
              figRef.current?.querySelector<SVGElement>('svg[tabindex="0"]')?.focus();
            }}>{L.back}</button>
          )}
          {crumbs.map((c, i) => (
            <span key={i} className="clui-crumb">
              {i > 0 && <span aria-hidden> › </span>}
              {c.onClick && i < crumbs.length - 1 ? (
                <button type="button" className="clui-crumb-btn" onClick={() => {
                    c.onClick?.();
                    if (drillBack) figRef.current?.querySelector<SVGElement>('svg[tabindex="0"]')?.focus();
                  }}>
                  {c.label}
                </button>
              ) : (
                <span aria-current={i === crumbs.length - 1 ? "location" : undefined}>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      {legend && legend.length > 0 && !failed && !loading && view === "chart" && (
        <Legend items={legend} hidden={legendHidden} onToggle={onLegendToggle} onHover={onLegendHover} />
      )}
      <p className="clui-sr" id={`${id}-s`}>
        {/* A chart that refused its data must not describe the part it could read as if it were the whole. */}
        {failed
          ? issues.filter((i) => i.level === "error").map((i) => i.message).join(" ")
          : (description ?? summary.replace(DEFAULT_WORDS.useArrowKeys, L.useArrowKeys))}
      </p>
      <div
        ref={ref}
        className="clui-plot"
        style={{ minHeight: height || 120, overflowX: minWidth && measured < minWidth ? "auto" : undefined }}
      >
        {loading ? (
          <ChartSkeleton height={height} label={L.loading} />
        ) : failed ? (
          <ChartMessage issues={issues} height={height} empty={empty ?? (L.noData === "No data" ? "No data to display" : L.noData)} />
        ) : view === "table" && table ? (
          <DataTable table={table} maxHeight={Math.max(height, 200)} />
        ) : measured > 0 ? (
          <ChartBoundary height={height} failedLabel={L.renderingFailed}>
            <div style={{ position: "relative", width: plotWidth, minHeight: height || undefined }}>
              {children({ width: plotWidth, height })}
            </div>
          </ChartBoundary>
        ) : (
          <div style={{ height: height || 120 }} aria-hidden />
        )}
      </div>
      {(notes.length > 0 || source || footnote) && (
        <figcaption className="clui-foot">
          {notes.map((n, i) => (
            <span key={i} className="clui-note" data-level={n.level}>
              {`${issuePrefix(n.level, n.level === "warning" ? L.check : L.note, locale)}: `}
              {issueMessage(n, locale)}
            </span>
          ))}
          {footnote && <span className="clui-note">{footnote}</span>}
          {source && <span className="clui-source">{L.source}: {source}</span>}
        </figcaption>
      )}
    </figure>
  );
}

function slug(s: string) {
  return (
    s
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "chart-data"
  );
}
