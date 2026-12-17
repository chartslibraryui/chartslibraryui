"use client";
import { useState } from "react";
import { announceChart } from "./frame.js";
export function useDrilldown(data, drill, rootLabel) {
    const [navigation, setNavigation] = useState(null);
    const stack = navigation?.root === data ? navigation.stack : [];
    if (navigation && navigation.root !== data)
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
