import { type KpiTileProps } from "./kpi-tile.js";
export interface KpiRowProps {
    items: (KpiTileProps & {
        id?: string;
    })[];
    minTileWidth?: number;
    className?: string;
    label?: string;
}
export declare function KpiRow({ items, minTileWidth, className, label }: KpiRowProps): import("react").JSX.Element;
