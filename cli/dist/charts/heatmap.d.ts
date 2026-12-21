import { type ReactNode, type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface HeatmapProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    row: string;
    column: string;
    value: string;
    format?: FormatInput;
    scale?: "sequential" | "diverging";
    center?: number;
    domain?: [number, number];
    labels?: boolean | "auto";
    columnOrder?: string[];
    rowOrder?: string[];
    cellHeight?: number;
}
export declare function Heatmap<T extends object = Row>(props: HeatmapProps<T>): ReactElement;
export declare function HeatGrid({ width, height, rows, cols, get, getRow, fill, ink, format: formatIn, labels, legend, rowMeta, rowMetaLabel, colHeader, footerRow }: {
    width: number;
    height: number;
    rows: string[];
    cols: string[];
    get: (r: string, c: string, rowIndex: number, colIndex: number) => number | null | undefined;
    getRow?: (r: string, c: string, rowIndex: number, colIndex: number) => object | undefined;
    fill: (v: number | null | undefined) => string;
    ink: (v: number | null | undefined) => string;
    format?: FormatInput;
    labels: boolean | "auto";
    legend?: ReactNode;
    rowMeta?: (r: string, rowIndex: number) => string;
    rowMetaLabel?: string;
    colHeader?: string;
    footerRow?: {
        label: string;
        values: (number | null)[];
    };
}): import("react").JSX.Element;
export declare function RampLegend({ scale, lo, hi, center, format: formatIn, capped }: {
    scale: "sequential" | "diverging";
    lo: number;
    hi: number;
    center?: number;
    format?: FormatInput;
    capped?: boolean;
}): import("react").JSX.Element;
