import { type Issue, type Row } from "./data.js";
import { type FormatInput } from "./format.js";
import type { TableColumn, TooltipRow } from "./frame.js";
import type { ChartWords } from "./words.js";
export type PointRanges = Record<string, {
    low: string;
    high: string;
}>;
type Bounds = {
    low: number | null;
    high: number | null;
    interval: [number, number] | null;
};
type RangeSeries = {
    key: string;
    label?: string;
};
type PreparedRange = {
    key: string;
    label: string;
    lowKey: string;
    highKey: string;
    points: Bounds[];
};
export declare function preparePointRanges(rows: Row[], series: RangeSeries[], input: PointRanges | undefined, positiveOnly?: boolean): {
    bySeries: Map<string, PreparedRange>;
    issues: Issue[];
};
export type PreparedRanges = ReturnType<typeof preparePointRanges>["bySeries"];
export declare function rangeTable(ranges: PreparedRanges, words: ChartWords, format: (key: string) => FormatInput | undefined): {
    columns: TableColumn[];
    cells(i: number): Row | undefined;
};
export declare function rangeTooltip(spec: PreparedRange | undefined, i: number, words: ChartWords, format?: FormatInput): TooltipRow[];
export declare function RangeWhisker({ center, a, b, cap, horizontal }: {
    center: number;
    a: number;
    b: number;
    cap: number;
    horizontal?: boolean;
}): import("react").JSX.Element;
export {};
