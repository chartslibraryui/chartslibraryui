import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type SeriesChartProps } from "./core/series.js";
export type AreaChartProps<T extends object = Row> = Omit<SeriesChartProps<T>, "zero">;
export declare function AreaChart<T extends object = Row>(props: AreaChartProps<T>): ReactElement;
