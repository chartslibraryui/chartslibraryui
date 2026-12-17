import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export const PATTERN_KINDS = ["solid", "diagonal", "dots", "horizontal", "cross", "vertical", "back-diagonal", "grid"];
export const patternOf = (index) => PATTERN_KINDS[index % PATTERN_KINDS.length];
const INK = "var(--clui-surface)";
function marks(kind) {
    switch (kind) {
        case "diagonal":
        case "back-diagonal":
        case "vertical":
            return _jsx("path", { d: "M2 -1V7", style: { stroke: INK, strokeWidth: 1.6 } });
        case "horizontal":
            return _jsx("path", { d: "M-1 2H7", style: { stroke: INK, strokeWidth: 1.6 } });
        case "dots":
            return _jsx("circle", { cx: 3, cy: 3, r: 1.25, style: { fill: INK } });
        case "cross":
        case "grid":
            return _jsx("path", { d: "M3 -1V7M-1 3H7", style: { stroke: INK, strokeWidth: 1.2 } });
        default:
            return null;
    }
}
const ROTATE = { diagonal: "rotate(45)", "back-diagonal": "rotate(-45)", cross: "rotate(45)" };
export function PatternDefs({ id, colors }) {
    return (_jsx("defs", { children: colors.map((color, i) => (_jsxs("pattern", { id: `${id}-${i}`, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: ROTATE[patternOf(i)], children: [_jsx("rect", { width: 6, height: 6, style: { fill: color } }), marks(patternOf(i))] }, i))) }));
}
export const patternFill = (id, index) => (patternOf(index) === "solid" ? null : `url(#${id}-${index})`);
export function patternBackground(color, index) {
    const ink = "var(--clui-surface)";
    switch (patternOf(index)) {
        case "diagonal":
            return { background: `repeating-linear-gradient(45deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
        case "back-diagonal":
            return { background: `repeating-linear-gradient(-45deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
        case "horizontal":
            return { background: `repeating-linear-gradient(0deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
        case "vertical":
            return { background: `repeating-linear-gradient(90deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
        case "dots":
            return { background: `radial-gradient(${ink} 1px, transparent 1.3px) 0 0 / 4px 4px, ${color}` };
        case "cross":
        case "grid":
            return {
                background: `repeating-linear-gradient(0deg, transparent 0 3px, ${ink} 3px 4px), repeating-linear-gradient(90deg, ${color} 0 3px, ${ink} 3px 4px)`,
            };
        default:
            return { background: color };
    }
}
