import { type CSSProperties, type ReactElement, type ReactNode } from "react";
import { type Favorable } from "./core/color.js";
import type { Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
export type TableColumnType = "text" | "number" | "bar" | "delta" | "sparkline";
export interface TableChartColumn {
    key: string;
    label: string;
    type?: TableColumnType;
    format?: FormatInput;
    favorable?: Favorable;
    sortable?: boolean;
    width?: number | string;
}
export interface TableChartProps<T extends object = Row> {
    data: T[];
    columns: TableChartColumn[];
    title?: ReactNode;
    subtitle?: ReactNode;
    source?: ReactNode;
    sortBy?: {
        key: string;
        dir: "asc" | "desc";
    };
    totals?: Row;
    className?: string;
    style?: CSSProperties;
    csv?: boolean;
    search?: boolean;
    pageSize?: number;
    maxHeight?: number;
    onSelect?: (e: {
        index: number;
        row: T;
    }) => void;
}
export declare function TableChart<T extends object = Row>(props: TableChartProps<T>): ReactElement;
