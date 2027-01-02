"use client";
import { useState } from "react";
import { announceChart } from "./frame.js";
function sameRows(a, b) {
    if (a === b)
        return true;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length)
        return false;
    return a.every((row, i) => {
        const other = b[i];
        if (Object.is(row, other))
            return true;
        if (!row || !other || typeof row !== "object" || typeof other !== "object")
            return false;
        const keys = Object.keys(row);
        return keys.length === Object.keys(other).length && keys.every((k) => Object.is(row[k], other[k]));
    });
}
export function useDrilldown(data, drill, rootLabel) {
    const [navigation, setNavigation] = useState(null);
    const same = !!navigation && sameRows(navigation.root, data);
    const stack = same ? navigation.stack : [];
    if (navigation && !same)
        setNavigation(null);
    const level = stack[stack.length - 1];
    const resolve = (row, label) => {
        const next = drill?.(row, label);
        if (!next)
            return;
        const branch = Array.isArray(next) ? { label, data: next } : { label: next.label ?? label, data: next.data };
        return branch.data.length ? branch : undefined;
    };
    const open = (branch) => {
        if (!branch.data.length)
            return;
        setNavigation({ root: data, stack: [...stack, branch] });
        announceChart(branch.label);
    };
    const go = (depth) => {
        setNavigation(depth ? { root: data, stack: stack.slice(0, depth) } : null);
        announceChart(stack[depth - 1]?.label ?? rootLabel);
    };
    const back = () => {
        if (!stack.length)
            return false;
        go(stack.length - 1);
        return true;
    };
    const onSelect = drill
        ? (e) => {
            if (!e.row)
                return;
            const branch = resolve(e.row, e.label ?? "");
            if (branch)
                open(branch);
        }
        : undefined;
    const crumbs = stack.length ? [
        { label: rootLabel, onClick: () => go(0) },
        ...stack.map((item, i) => ({ label: item.label, onClick: i < stack.length - 1 ? () => go(i + 1) : undefined })),
    ] : undefined;
    return { data: level?.data ?? data, onSelect, crumbs, depth: stack.length, level, stack, resolve, open, back };
}
