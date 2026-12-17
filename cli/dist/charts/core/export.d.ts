export declare function chartToSvg(figure: HTMLElement): {
    svg: string;
    width: number;
    height: number;
};
export declare function chartToPng(figure: HTMLElement, scale?: number): Promise<Blob>;
export declare function downloadChart(figure: HTMLElement, kind: "svg" | "png", name?: string): Promise<void>;
