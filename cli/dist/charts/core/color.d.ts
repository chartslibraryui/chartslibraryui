export declare const PALETTE_SIZE = 8;
export declare const color: {
    series: (i: number) => string;
    seriesInk: (i: number) => string;
    accent: string;
    context: string;
    contextSoft: string;
    ink: string;
    ink2: string;
    ink3: string;
    grid: string;
    axis: string;
    surface: string;
    good: string;
    bad: string;
    goodText: string;
    badText: string;
    warn: string;
    warnText: string;
    neutral: string;
    total: string;
    forecast: string;
    seq: (step: number) => string;
    seqInk: (step: number) => string;
    div: (step: number) => string;
    divInk: (step: number) => string;
};
export interface SeriesLike {
    key: string;
    color?: string;
}
export declare function seriesColors(series: SeriesLike[], highlight?: string | string[]): Record<string, string>;
export type Favorable = "up" | "down" | "none";
export type Tone = "good" | "bad" | "neutral";
export declare function toneOf(delta: number | null | undefined, favorable?: Favorable): Tone;
export declare const toneColor: (tone: Tone) => string;
export declare const toneText: (tone: Tone) => string;
export declare const arrowGlyph: (delta: number | null | undefined) => "" | "▲" | "▼";
export declare const toneWord: (tone: Tone) => "favorable" | "unfavorable" | "no change";
