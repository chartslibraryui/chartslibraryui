"use client";
import { useEffect, useRef, useState } from "react";
export function useDrilldown(data, drill, rootLabel) {
    const [stack, setStack] = useState([]);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        setStack([]);
    }, [data]);
    const onSelect = drill
        ? (e) => {
            if (!e.row)
                return;
            const label = e.label ?? "";
            const next = drill(e.row, label);
            if (!next)
                return;
            const level = Array.isArray(next) ? { label, data: next } : { label: next.label ?? label, data: next.data };
            if (!level.data?.length)
                return;
            setStack((s) => [...s, level]);
        }
        : undefined;
    const crumbs = stack.length
        ? [
            { label: rootLabel, onClick: () => setStack([]) },
            ...stack.map((l, i) => ({ label: l.label, onClick: i < stack.length - 1 ? () => setStack((s) => s.slice(0, i + 1)) : undefined })),
        ]
        : undefined;
    return { data: stack.length ? stack[stack.length - 1].data : data, onSelect, crumbs, depth: stack.length };
}
