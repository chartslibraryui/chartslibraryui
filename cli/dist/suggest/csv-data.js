export const MAX_ROWS = 50000;
const DETECT_CHARS = 32_000;
const DETECT_ROWS = 30;
export function detectDelimiter(text, more = false) {
    const sample = text.slice(0, DETECT_CHARS);
    let best = ",";
    let bestScore = [0, 0, 0];
    for (const delimiter of ["\t", ";", "|", ","]) {
        const rows = [];
        for (const row of csvRows([sample], delimiter)) {
            rows.push(row);
            if (rows.length > DETECT_ROWS)
                break;
        }
        if (rows.length > 2 && (more || rows.length > DETECT_ROWS || text.length > DETECT_CHARS))
            rows.pop();
        const [header, ...body] = rows;
        if (!header || header.length < 2)
            continue;
        const cells = body.flat().filter((cell) => cell.trim());
        const score = [
            body.length ? body.filter((row) => row.length === header.length).length / body.length : 0,
            cells.length ? cells.filter((cell) => parseNumber(cell) !== null || parseDate(cell) !== null).length / cells.length : 0,
            header.length,
        ];
        const at = score.findIndex((value, i) => value !== bestScore[i]);
        if (at >= 0 && score[at] > bestScore[at]) {
            best = delimiter;
            bestScore = score;
        }
    }
    return best;
}
export function csvSource(raw, more = false) {
    const start = (s) => s.replace(/^\uFEFF/, "").replace(/^(?:[ \t]*[\r\n])+/, "");
    const text = start(raw);
    const own = /^("?)sep=([^\r\n])\1[;,\t]*(?:\r\n?|\n)/i.exec(text);
    if (own)
        return { text: start(text.slice(own[0].length)), delimiter: own[2] };
    return { text, delimiter: detectDelimiter(text, more) };
}
export function oneColumnHint(name) {
    return /[,;\t|]/.test(name)
        ? "The whole line is inside quotes, so it is read as one column. Save the file again as CSV, or remove the quotes at the start and end of each line."
        : "Columns can be separated by a comma, semicolon, tab or |. For another sign, add a first line such as sep=^ to the file.";
}
export function decimalEvidence(cells) {
    const cores = cells.map((cell) => /\d[\d.,]*/.exec(cell.replace(/[\s\u00a0\u202f'’]/g, ""))?.[0] ?? "");
    return {
        comma: cores.some((s) => /^\d*,(?:\d{1,2}|\d{4,})$|^0,\d+$|\.\d{3},\d+$|\.\d{3}\.\d{3}/.test(s)),
        point: cores.some((s) => /^\d*\.(?:\d{1,2}|\d{4,})$|^0\.\d+$|,\d{3}\.\d+$|,\d{2,3},\d{3}/.test(s)),
        cores,
    };
}
export function* csvRows(chunks, delimiter) {
    let row = [];
    let field = "";
    let quoted = false;
    let quote = false;
    let skipLF = false;
    for (const chunk of chunks) {
        for (const ch of chunk) {
            if (quote) {
                quote = false;
                if (ch === '"') {
                    field += ch;
                    continue;
                }
                quoted = false;
            }
            if (skipLF) {
                skipLF = false;
                if (ch === "\n")
                    continue;
            }
            if (quoted) {
                if (ch === '"')
                    quote = true;
                else
                    field += ch;
            }
            else if (ch === '"' && field === "") {
                quoted = true;
            }
            else if (ch === delimiter) {
                row.push(field);
                field = "";
            }
            else if (ch === "\n" || ch === "\r") {
                row.push(field);
                if (row.some((cell) => cell.trim() !== ""))
                    yield row;
                row = [];
                field = "";
                skipLF = ch === "\r";
            }
            else {
                field += ch;
            }
        }
    }
    row.push(field);
    if (row.some((cell) => cell.trim() !== ""))
        yield row;
}
export function parseRows(text, delimiter) {
    const rows = [];
    for (const row of csvRows([text], delimiter)) {
        rows.push(row);
        if (rows.length === MAX_ROWS + 2)
            break;
    }
    return rows;
}
const CURRENCY_SYMBOLS = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR", "R$": "BRL", CHF: "CHF" };
export function parseNumber(raw, decimalComma = false) {
    let s = raw.trim();
    if (!s)
        return null;
    let currency;
    for (const [sym, code] of Object.entries(CURRENCY_SYMBOLS)) {
        if (s.includes(sym)) {
            currency = code;
            s = s.replace(sym, "");
        }
    }
    s = s.replace(/^(?:zł|kč)\s*|\s*(?:zł|kč)\.?$/i, (m) => {
        currency = /z/i.test(m) ? "PLN" : "CZK";
        return "";
    });
    s = s.replace(/^(?:USD|EUR|GBP|PLN|CZK|SEK|NOK|DKK|HUF|RON|CAD|AUD)(?![A-Za-z])|(?<![A-Za-z])(?:USD|EUR|GBP|PLN|CZK|SEK|NOK|DKK|HUF|RON|CAD|AUD)$/i, (m) => {
        currency = m.toUpperCase();
        return "";
    });
    let negative = false;
    if (/^\(.*\)$/.test(s.trim())) {
        negative = true;
        s = s.trim().slice(1, -1);
    }
    s = s.replace(/[\s  ']/g, "");
    const percent = s.endsWith("%");
    if (percent)
        s = s.slice(0, -1);
    if (s.startsWith("−"))
        s = "-" + s.slice(1);
    if (!/^[-+]?[\d.,]+(e[-+]?\d+)?$/i.test(s) || !/\d/.test(s))
        return null;
    const lastDot = s.lastIndexOf(".");
    const lastComma = s.lastIndexOf(",");
    if (lastDot >= 0 && lastComma >= 0) {
        s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    }
    else if (lastComma >= 0) {
        const groups = /^[-+]?\d{1,3}(,\d{3})+$/.test(s);
        const single = s.split(",").length === 2;
        s = single && (decimalComma || !groups) ? s.replace(",", ".") : s.replace(/,/g, "");
    }
    else if (decimalComma && /^[-+]?\d{1,3}(\.\d{3})+$/.test(s)) {
        s = s.replace(/\./g, "");
    }
    const n = Number(s);
    if (!Number.isFinite(n))
        return null;
    let value = negative ? -n : n;
    if (percent)
        value = value / 100;
    return { value, percent, currency };
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function parseDate(raw, dayFirst = false) {
    const s = raw.trim();
    if (!s)
        return null;
    let m = s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?.*)?$/);
    if (m)
        return utc(+m[1], +m[2], m[3] ? +m[3] : 1);
    m = s.match(/^(\d{4})\/(\d{1,2})(?:\/(\d{1,2}))?$/);
    if (m)
        return utc(+m[1], +m[2], m[3] ? +m[3] : 1);
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:\s.*)?$/);
    if (m) {
        const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
        return dayFirst ? utc(y, +m[2], +m[1]) : utc(y, +m[1], +m[2]);
    }
    m = s.match(/^([A-Za-z]{3,9})\.?[\s-]+'?(\d{2}|\d{4})$/);
    if (m) {
        const mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
        if (mi >= 0)
            return utc(m[2].length === 2 ? 2000 + +m[2] : +m[2], mi + 1, 1);
    }
    m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3,9})\.?[\s-](\d{2,4})$/);
    if (m) {
        const mi = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
        if (mi >= 0)
            return utc(m[3].length === 2 ? 2000 + +m[3] : +m[3], mi + 1, +m[1]);
    }
    m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
    if (m) {
        const mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
        if (mi >= 0)
            return utc(+m[3], mi + 1, +m[2]);
    }
    m = s.match(/^(\d{4})[\s-]?Q([1-4])$/i) ?? s.match(/^Q([1-4])[\s-]?(\d{4})$/i);
    if (m) {
        const [y, q] = m[1].length === 4 ? [+m[1], +m[2]] : [+m[2], +m[1]];
        return utc(y, (q - 1) * 3 + 1, 1);
    }
    return null;
}
export function utc(y, mo, d) {
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31)
        return null;
    const t = Date.UTC(y, mo - 1, d);
    const dt = new Date(t);
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? t : null;
}
export function toKey(name, used) {
    const words = name
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^A-Za-z0-9]+/g, " ")
        .trim()
        .split(" ")
        .filter(Boolean);
    let key = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join("") || "column";
    if (/^\d/.test(key))
        key = "c" + key;
    let k = key;
    for (let i = 2; used.has(k); i++)
        k = key + i;
    used.add(k);
    return k;
}
const CURRENCY_NAME = /revenue|sales|price|cost|amount|mrr|arr|spend|profit|income|budget|expense|usd|eur|gbp|value|gmv|payment|salary|fee|margin \$|cash|ltv|cac|arpu|aov/i;
const PERCENT_NAME = /rate|pct|percent|margin|share|ratio|ctr|conversion|churn|retention|%/i;
const MEAN_NAME = /rate|pct|percent|margin|share|ratio|ctr|price|avg|average|mean|score|rating|nps|csat|temperature|age|aov|arpu|duration|time|latency|per /i;
const DOWN_NAME = /cost|expense|spend|churn|cac|refund|return|latency|bounce|error|defect|complaint|debt|loss|burn|downtime|cancel|days to|time to|delay|overdue|unsubscribe/i;
const ID_NAME = /(^|[^a-z])(id|zip|postal|code|phone|number|no\.?|#|sku|ean|isbn)([^a-z]|$)/i;
export function parseCsv(text) {
    const { text: clean, delimiter } = csvSource(text);
    const all = parseRows(clean, delimiter);
    if (all.length < 2)
        return { columns: [], rows: [], delimiter, truncated: false };
    return inferCsv(all[0], all.slice(1, MAX_ROWS + 1), delimiter, { truncated: all.length - 1 > MAX_ROWS });
}
export function inferCsv(header, records, delimiter, { truncated = false, numberThreshold = 0.9, preserveHeader = false } = {}) {
    const width = Math.max(header.length, ...records.slice(0, 49).map((r) => r.length));
    const body = records.map((r) => Array.from({ length: width }, (_, i) => (r[i] ?? "").trim()));
    const used = new Set();
    const columns = [];
    const typed = body.map(() => []);
    for (let c = 0; c < width; c++) {
        const label = header[c] ?? "";
        const name = (preserveHeader ? label : label.trim()) || `Column ${c + 1}`;
        const key = toKey(name, used);
        const raw = body.map((r) => r[c]);
        const filled = raw.filter((v) => v !== "" && !/^(n\/?a|null|none|-|—)$/i.test(v));
        const distinct = new Set(filled).size;
        const col = { name, key, kind: "text", distinct };
        const evidence = decimalEvidence(filled);
        const decimalComma = evidence.comma === evidence.point ? delimiter === ";" : evidence.comma;
        const nums = filled.map((v) => parseNumber(v, decimalComma));
        const numOk = filled.length > 0 && nums.filter(Boolean).length / filled.length >= numberThreshold;
        const yearLike = numOk && /year|yr|année|jahr|año/i.test(name) && nums.every((n) => !n || (Number.isInteger(n.value) && n.value >= 1900 && n.value <= 2200));
        let dates = [];
        let dateOk = false;
        if (!numOk || yearLike) {
            const dayFirst = filled.some((v) => {
                const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/);
                return !!m && +m[1] > 12;
            });
            dates = raw.map((v) => (yearLike && /^\d{4}$/.test(v) ? utc(+v, 1, 1) : parseDate(v, dayFirst)));
            dateOk = filled.length > 0 && dates.filter((d) => d !== null).length / filled.length >= 0.9;
        }
        if (dateOk) {
            col.kind = "date";
            raw.forEach((_, i) => (typed[i][c] = dates[i]));
        }
        else if (numOk) {
            col.kind = "number";
            const values = raw.map((v) => (v === "" ? null : (parseNumber(v, decimalComma)?.value ?? null)));
            raw.forEach((_, i) => (typed[i][c] = values[i]));
            const anyPercent = nums.some((n) => n?.percent);
            const cur = nums.find((n) => n?.currency)?.currency;
            const vals = values.filter((v) => v !== null);
            const allInt = vals.every((v) => Number.isInteger(v));
            const within1 = vals.length > 0 && vals.every((v) => Math.abs(v) <= 1.5);
            if (anyPercent || (PERCENT_NAME.test(name) && within1))
                col.fmt = "percent";
            else if (cur || CURRENCY_NAME.test(name)) {
                col.fmt = "currency";
                col.currency = cur ?? "USD";
            }
            else
                col.fmt = allInt ? "integer" : "number";
            col.agg = col.fmt === "percent" || MEAN_NAME.test(name) ? "mean" : "sum";
            col.direction = DOWN_NAME.test(name) ? "down" : "up";
            const sequential = c === 0 && allInt && vals.length > 5 && distinct === vals.length && vals.every((v, i) => i === 0 || v === vals[i - 1] + 1);
            col.isId = ID_NAME.test(name) || sequential;
        }
        else {
            raw.forEach((v, i) => (typed[i][c] = v === "" ? null : v));
            col.kind = distinct <= Math.max(2, Math.min(60, filled.length * 0.9)) && distinct > 0 ? "category" : "text";
        }
        columns.push(col);
    }
    const rows = typed.map((vals) => Object.fromEntries(columns.map((col, i) => [col.key, vals[i] ?? null])));
    return { columns, rows, delimiter, truncated };
}
