import type { CSSProperties } from "react";
export declare const PATTERN_KINDS: readonly ["solid", "diagonal", "dots", "horizontal", "cross", "vertical", "back-diagonal", "grid"];
export type PatternKind = (typeof PATTERN_KINDS)[number];
export declare const patternOf: (index: number) => PatternKind;
export declare function PatternDefs({ id, colors }: {
    id: string;
    colors: string[];
}): import("react").JSX.Element;
export declare const patternFill: (id: string, index: number) => string | null;
export declare function patternBackground(color: string, index: number): CSSProperties;
