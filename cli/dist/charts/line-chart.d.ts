import type { Row } from "./core/data.js";
import type { PointRanges } from "./core/point-ranges.js";
import type { ReactElement } from "react";
import { type SeriesChartProps } from "./core/series.js";
export type LineChartProps<T extends object = Row> = SeriesChartProps<T> & {
    pointRanges?: PointRanges;
};
export declare function LineChart<T extends object = Row>(props: LineChartProps<T>): ReactElement;
