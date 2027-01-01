import { type ReactNode, type SVGProps } from "react";
export declare const AXIS_FONT = 11;
export declare const LABEL_FONT = 11;
export declare function axisWidth(labels: string[], fontSize?: number, pad?: number): number;
export declare const AXIS_TITLE_ROOM = 14;
export declare function AxisLabel({ text, x, anchor, maxWidth }: {
    text: string;
    x?: number;
    anchor?: "start" | "end";
    maxWidth: number;
}): import("react").JSX.Element;
export declare function YGrid({ ticks, y, x0, x1, format, labels, }: {
    ticks: number[];
    y: (v: number) => number;
    x0: number;
    x1: number;
    format: (v: number) => string;
    labels?: boolean;
}): import("react").JSX.Element;
export declare function XGrid({ ticks, x, y0, y1, format, labels, labelY, }: {
    ticks: number[];
    x: (v: number) => number;
    y0: number;
    y1: number;
    format: (v: number) => string;
    labels?: boolean;
    labelY?: number;
}): import("react").JSX.Element;
export type LabelMode = "auto" | "thin" | "wrap" | "rotate";
export interface XLabelPlan {
    mode: "plain" | "thin" | "wrap" | "rotate";
    extra: number;
    lines?: string[][];
}
export declare function planXLabels(labels: string[], step: number, mode?: LabelMode): XLabelPlan;
export declare function XLabels({ positions, labels, y, maxLabelWidth, anchorEnds, x0, x1, ticks, tickTop, plan, }: {
    positions: number[];
    labels: string[];
    y: number;
    plan?: XLabelPlan;
    maxLabelWidth?: number;
    anchorEnds?: boolean;
    x0?: number;
    x1?: number;
    ticks?: boolean;
    tickTop?: number;
}): import("react").JSX.Element;
export declare function PeriodShade({ x0, x1, top, bottom, label, kind, }: {
    x0: number;
    x1: number;
    top: number;
    bottom: number;
    label?: string;
    kind?: "forecast" | "partial";
}): import("react").JSX.Element | null;
export declare function RefLine({ y, x0, x1, label, align, }: {
    y: number;
    x0: number;
    x1: number;
    label?: ReactNode;
    align?: "start" | "end";
}): import("react").JSX.Element;
export declare function RefBand({ y0, y1, x0, x1, label, }: {
    y0: number;
    y1: number;
    x0: number;
    x1: number;
    label?: ReactNode;
}): import("react").JSX.Element;
export declare function EventLine({ x, top, bottom, label, right, row, }: {
    x: number;
    top: number;
    bottom: number;
    label?: ReactNode;
    right: number;
    row?: number;
}): import("react").JSX.Element;
export declare function eventRows(xs: number[], gap?: number): number[];
export declare function HaloText(props: SVGProps<SVGTextElement>): import("react").JSX.Element;
export declare function placeEndLabels(ys: number[], minGap?: number, top?: number, bottom?: number, maxShift?: number): number[] | null;
