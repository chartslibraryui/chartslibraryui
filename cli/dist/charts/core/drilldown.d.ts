import { type Crumb } from "./frame.js";
import type { ChartSelectEvent } from "./words.js";
export type Drilldown<T> = (row: T, label: string) => T[] | {
    label?: string;
    data: T[];
} | null | undefined;
interface Level<T> {
    label: string;
    data: T[];
    unfolded?: boolean;
}
export declare function useDrilldown<T>(data: T[], drill: Drilldown<T> | undefined, rootLabel: string): {
    data: T[];
    onSelect: ((e: ChartSelectEvent<T>) => void) | undefined;
    crumbs: Crumb[] | undefined;
    depth: number;
    level: Level<T>;
    stack: Level<T>[];
    resolve: (row: T, label: string) => Level<T> | undefined;
    open: (branch: Level<T>) => void;
    back: () => boolean;
};
export {};
