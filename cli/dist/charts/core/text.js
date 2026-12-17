const NARROW = new Set("iljtfrI.,:;'|!()[]{} ".split(""));
const WIDE = new Set("mwMW@%&".split(""));
export function textWidth(text, fontSize = 12) {
    let w = 0;
    for (const ch of text) {
        if (NARROW.has(ch))
            w += 0.3;
        else if (WIDE.has(ch))
            w += 0.86;
        else if (ch >= "0" && ch <= "9")
            w += 0.57;
        else if (ch >= "A" && ch <= "Z")
            w += 0.66;
        else if (ch.charCodeAt(0) > 0x2e80)
            w += 1;
        else
            w += 0.53;
    }
    return w * fontSize;
}
export function truncate(text, maxWidth, fontSize = 12) {
    if (textWidth(text, fontSize) <= maxWidth)
        return text;
    const chars = [...text];
    let lo = 0;
    let hi = chars.length;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (textWidth(chars.slice(0, mid).join("") + "…", fontSize) <= maxWidth)
            lo = mid;
        else
            hi = mid - 1;
    }
    return lo <= 0 ? "…" : chars.slice(0, lo).join("").trimEnd() + "…";
}
export function thinLabels(positions, labels, fontSize = 11, gap = 10) {
    const n = positions.length;
    if (n === 0)
        return [];
    const widths = labels.map((l) => textWidth(l, fontSize));
    for (let stride = 1; stride <= n; stride++) {
        const keep = positions.map((_, i) => i % stride === 0);
        if (stride > 1 && (n - 1) % stride !== 0) {
            let lastKept = n - 1 - ((n - 1) % stride);
            const fits = positions[n - 1] - widths[n - 1] / 2 - (positions[lastKept] + widths[lastKept] / 2) >= gap;
            if (fits)
                keep[n - 1] = true;
            else if (lastKept > 0) {
                keep[lastKept] = false;
                keep[n - 1] = true;
                lastKept = n - 1;
            }
        }
        let ok = true;
        let prev = -1;
        for (let i = 0; i < n && ok; i++) {
            if (!keep[i])
                continue;
            if (prev >= 0 && positions[i] - widths[i] / 2 - (positions[prev] + widths[prev] / 2) < gap)
                ok = false;
            prev = i;
        }
        if (ok)
            return keep;
    }
    return positions.map((_, i) => i === 0);
}
const SINGULAR = { are: "is", have: "has", were: "was", "weren't": "wasn't", "don't": "doesn't" };
export function plural(n, word, words = `${word}s`) {
    return `${n} ${n === 1 ? word : words}`;
}
export function agree(n, many) {
    if (n !== 1)
        return many;
    return SINGULAR[many] ?? `${many}s`;
}
