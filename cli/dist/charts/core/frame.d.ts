import { type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { type Issue, type Row } from "./data.js";
import type { FormatInput } from "./format.js";
import { type ChartWords, type ChartSelectEvent } from "./words.js";
export { ChartWordsProvider, DEFAULT_WORDS, useWords, type ChartWords, type ChartSelectEvent } from "./words.js";
export declare function useWidth<T extends HTMLElement>(fixed?: number, fallback?: number): readonly [import("react").RefObject<T | null>, number];
export type KeyShape = "line" | "dash" | "square" | "dot" | "ring" | "band";
export interface LegendItem {
    key: string;
    label: string;
    color: string;
    shape?: KeyShape;
    swatch?: CSSProperties;
    fixed?: boolean;
}
export declare function KeySwatch({ color, shape, swatch }: {
    color: string;
    shape?: KeyShape;
    swatch?: CSSProperties;
}): import("react").JSX.Element;
export declare function Legend({ items, hidden, onToggle, onHover, }: {
    items: LegendItem[];
    hidden?: Set<string>;
    onToggle?: (key: string) => void;
    onHover?: (key: string | null) => void;
}): import("react").JSX.Element | null;
export declare function useSeriesToggle(keys: string[]): {
    hidden: Set<string>;
    toggle: (key: string) => void;
    focus: string | null;
    setFocus: import("react").Dispatch<import("react").SetStateAction<string | null>>;
};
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
export type TooltipRenderer<T = Row> = (point: {
    data: Readonly<TooltipData>;
    row: T | undefined;
}) => ReactNode | {
    append: ReactNode;
};
export declare function useCustomTooltip(): boolean;
export declare function announceChart(text: string): void;
export declare function tooltipText(data: TooltipData): string;
export declare function ChartTooltip({ x, y, width, height, data, row, announcementKey, }: {
    x: number;
    y: number;
    width: number;
    height: number;
    data: TooltipData | null;
    row?: object;
    announcementKey?: unknown;
}): import("react").JSX.Element | null;
export declare function localPoint(e: PointerEvent<Element>): {
    x: number;
    y: number;
};
export declare function useActiveIndex(count: number, opts?: {
    columns?: number;
    describe?: (i: number) => Omit<ChartSelectEvent<object>, "index"> & {
        index?: number;
    };
    announce?: (i: number) => string;
    pointKeys?: readonly unknown[];
    onEscape?: () => boolean;
    canSelect?: (i: number) => boolean;
}): {
    active: number | null;
    setActive: (i: number | null) => void;
    selectIndex: (i: number | null) => void;
    keyProps: {
        tabIndex: number;
        onKeyDown: (e: KeyboardEvent) => void;
        onBlur: (e: FocusEvent<Element>) => void;
        onClick: (() => void) | undefined;
        "data-selectable": string | undefined;
    };
};
export interface TableColumn {
    key: string;
    label: string;
    align?: "left" | "right";
    format?: (value: unknown, row: Row) => string;
}
export interface TableData {
    columns: TableColumn[];
    rows: Row[];
    caption?: string;
}
export declare const TABLE_VIEW_LIMIT = 1000;
export declare function DataTable({ table, maxHeight }: {
    table: TableData;
    maxHeight?: number;
}): import("react").JSX.Element;
export declare function downloadCSV(table: TableData, filename?: string): void;
export declare function ChartMessage({ issues, height, empty: emptyText, title }: {
    issues: Issue[];
    height: number;
    empty?: ReactNode;
    title?: string;
}): import("react").JSX.Element;
export declare function ChartSkeleton({ height, label }: {
    height: number;
    label?: string;
}): import("react").JSX.Element;
export type ChartMode = "light" | "dark" | "auto";
export interface FrameProps<T = Row> {
    title?: ReactNode;
    description?: string;
    subtitle?: ReactNode;
    source?: ReactNode;
    footnote?: ReactNode;
    height?: number;
    width?: number;
    mode?: ChartMode;
    toolbar?: boolean;
    showNotes?: boolean | "warnings";
    loading?: boolean;
    empty?: ReactNode;
    className?: string;
    style?: CSSProperties;
    titleAs?: "h2" | "h3" | "h4" | "div";
    words?: Partial<ChartWords>;
    onSelect?: (e: ChartSelectEvent<T>) => void;
    syncId?: string;
    renderTooltip?: TooltipRenderer<T>;
}
export interface Crumb {
    label: string;
    onClick?: () => void;
}
export interface ChartFrameProps extends FrameProps {
    issueFormat?: FormatInput;
    legend?: LegendItem[];
    legendHidden?: Set<string>;
    onLegendToggle?: (key: string) => void;
    onLegendHover?: (key: string | null) => void;
    issues?: Issue[];
    table?: TableData;
    summary: string;
    csvName?: string;
    minWidth?: number;
    defaultView?: "chart" | "table";
    crumbs?: Crumb[];
    drillBack?: () => void;
    children: (size: {
        width: number;
        height: number;
    }) => ReactNode;
}
export declare function ChartFrame(props: ChartFrameProps): import("react").JSX.Element;
