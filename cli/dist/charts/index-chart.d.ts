import { type ReactElement } from "react";
import { type SeriesChartProps } from "./core/series.js";
import { type Row } from "./core/data.js";
export interface IndexChartProps<T extends object = Row> extends Omit<SeriesChartProps<T>, "format" | "zero"> {
    onSelect?: SeriesChartProps<T>["onSelect"];
    base?: string | number;
}
export declare function IndexChart<T extends object = Row>(props: IndexChartProps<T>): ReactElement;
