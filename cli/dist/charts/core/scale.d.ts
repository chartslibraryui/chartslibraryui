import type { DateGrain } from "./format.js";
export interface LinearScale {
    (value: number): number;
    domain: [number, number];
    range: [number, number];
    invert(px: number): number;
}
export declare function linearScale(domain: [number, number], range: [number, number]): LinearScale;
export declare function niceTicks(min: number, max: number, count?: number): number[];
export interface ValueDomainOptions {
    includeZero?: boolean;
    ticks?: number;
    domain?: [number | null, number | null];
    ensureSpan?: boolean;
}
export declare function valueDomain(values: number[], opts?: ValueDomainOptions): {
    domain: [number, number];
    ticks: number[];
};
export declare function validAxisDomain(domain: [number | null, number | null] | undefined, log?: boolean): [number | null, number | null] | undefined;
export declare function outsideAxis(value: number, domain?: [number | null, number | null]): boolean;
export declare function logScale(domain: [number, number], range: [number, number]): LinearScale;
export declare function logDomain(values: number[], opts?: {
    domain?: [number | null, number | null];
    ensureSpan?: boolean;
}): {
    domain: [number, number];
    ticks: number[];
};
export interface BandScale {
    (index: number): number;
    bandwidth: number;
    step: number;
    count: number;
    indexAt(px: number): number;
}
export declare function bandScale(count: number, range: [number, number], opts?: {
    paddingInner?: number;
    paddingOuter?: number;
}): BandScale;
export interface PointScale {
    (index: number): number;
    step: number;
    count: number;
    indexAt(px: number): number;
}
export declare function pointScale(count: number, range: [number, number], padding?: number): PointScale;
export declare function nearestIndex(sorted: number[], target: number): number;
export declare function timeTicks(min: number, max: number, count?: number, grain?: DateGrain, clock?: boolean): {
    ticks: number[];
    grain: DateGrain;
};
export declare function sequentialStep(value: number, min: number, max: number, steps?: number): number;
export declare function divergingStep(value: number, maxAbs: number, center?: number): number;
