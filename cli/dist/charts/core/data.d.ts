export type IssueLevel = "error" | "warning" | "note";
export interface Issue {
    level: IssueLevel;
    message: string;
    translations?: {
        fr: string;
        de: string;
    };
}
export declare function localizedIssue(message: string, fr: string, de: string): {
    message: string;
    translations: {
        fr: string;
        de: string;
    };
};
export declare function issueMessage(issue: Pick<Issue, "message" | "translations">, locale?: string): string;
export declare function issuePrefix(level: IssueLevel, label: string, locale?: string): string;
export type Row = Record<string, unknown>;
export declare function liveWindowSize(value: unknown): number | undefined;
export declare function latestRows<T>(rows: T[], size: number | undefined): T[];
export declare function costConvention(values: Iterable<number | null | undefined>): {
    multiplier: 1 | -1;
    issue?: Issue;
};
export declare function unmatchedNames(prop: string, key: string, wanted: unknown, ids: string[]): Issue[];
export declare function isNum(v: unknown): v is number;
export declare function readNum(v: unknown): {
    value: number | null;
    state: "ok" | "missing" | "invalid";
};
export declare function column(rows: Row[], key: string): {
    values: (number | null)[];
    missing: number;
    invalid: number;
    invalidRows: number[];
};
export declare function checkRows(rows: unknown, opts: {
    name?: string;
    xKey?: string;
    valueKeys: string[];
    requireValues?: boolean;
    allowMissing?: boolean;
    maxSeries?: number;
}): Issue[];
export declare const hasError: (issues: Issue[]) => boolean;
export declare const looksLikeDate: (value: unknown) => value is string;
export declare function parseDate(v: unknown): number | null;
export declare function sum(values: (number | null)[]): number;
export declare function extent(values: (number | null | undefined)[]): [number, number] | null;
export declare function quantile(sorted: number[], p: number): number;
export declare function toCSV(columns: {
    key: string;
    label: string;
}[], rows: Row[]): string;
