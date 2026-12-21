export function localizedIssue(message, fr, de) {
    return { message, translations: { fr, de } };
}
function noteLanguage(locale) {
    const language = locale?.split("-")[0].toLowerCase();
    return language === "fr" || language === "de" ? language : undefined;
}
export function issueMessage(issue, locale) {
    const language = noteLanguage(locale);
    return (language && issue.translations?.[language]) || issue.message;
}
export function issuePrefix(level, label, locale) {
    const warning = level === "warning";
    if (label !== (warning ? "Check" : "Note"))
        return label;
    const language = noteLanguage(locale);
    if (language === "fr")
        return warning ? "À vérifier" : "Note";
    if (language === "de")
        return warning ? "Prüfen" : "Hinweis";
    return label;
}
export function liveWindowSize(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}
export function latestRows(rows, size) {
    return size !== undefined && Array.isArray(rows) && rows.length > size ? rows.slice(-size) : rows;
}
export function costConvention(values) {
    let negative = 0;
    let positive = 0;
    for (const value of values) {
        if (value == null || !Number.isFinite(value))
            continue;
        if (value < 0)
            negative++;
        if (value > 0)
            positive++;
    }
    if (!negative)
        return { multiplier: 1 };
    if (negative === positive) {
        return { multiplier: 1, issue: { level: "error", message: "Mixed cost signs: as many costs are negative as positive. Write costs with one sign, and credits with the other." } };
    }
    if (negative < positive) {
        return { multiplier: 1, issue: { level: "note", ...localizedIssue("Costs are positive here, so negative cost values are read as credits.", "Les coûts sont positifs. Les valeurs négatives sont traitées comme des avoirs.", "Kosten sind positiv. Negative Werte werden als Gutschriften behandelt.") } };
    }
    return {
        multiplier: -1,
        issue: { level: "note", ...localizedIssue(`Negative cost values are shown as positive expenses for comparison.${positive ? " Positive ones are read as credits." : ""}`, positive ? "Les coûts négatifs sont affichés comme des charges positives pour la comparaison. Les coûts positifs sont traités comme des avoirs." : "Les coûts négatifs sont affichés comme des charges positives pour la comparaison.", positive ? "Negative Kosten werden zum Vergleich als positive Ausgaben gezeigt. Positive Kosten gelten als Gutschriften." : "Negative Kosten werden zum Vergleich als positive Ausgaben gezeigt.") },
    };
}
export function unmatchedNames(prop, key, wanted, ids) {
    if (wanted === undefined || wanted === null || !ids.length)
        return [];
    const have = new Set(ids);
    const missing = (Array.isArray(wanted) ? wanted : [wanted]).map(String).filter((w) => !have.has(w));
    if (!missing.length)
        return [];
    const loose = (v) => v.replace(/[’'\s]/g, "").toLowerCase();
    const near = ids.find((id) => loose(id) === loose(missing[0]));
    const names = missing.slice(0, 3).map((m) => `"${m}"`).join(", ") + (missing.length > 3 ? ", …" : "");
    const one = missing.length === 1;
    return [
        {
            level: "warning",
            ...localizedIssue(`${prop}: ${names} ${one ? "is not a" : "are not"} "${key}" value${one ? "" : "s"}, so nothing is marked${near ? `. Did you mean "${near}"?` : "."}`, prop + ": aucune correspondance dans « " + key + " » pour " + names + ". Aucun repère affiché." + (near ? " Vouliez-vous dire « " + near + " » ?" : ""), prop + ": kein Treffer in „" + key + "“ für " + names + ". Es wird nichts markiert." + (near ? " Meinten Sie „" + near + "“?" : "")),
        },
    ];
}
export function isNum(v) {
    return typeof v === "number" && Number.isFinite(v);
}
export function readNum(v) {
    if (v === null || v === undefined)
        return { value: null, state: "missing" };
    if (typeof v === "number") {
        if (Number.isFinite(v))
            return { value: v, state: "ok" };
        if (Number.isNaN(v))
            return { value: null, state: "missing" };
        return { value: null, state: "invalid" };
    }
    return { value: null, state: "invalid" };
}
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function column(rows, key) {
    let missing = 0;
    let invalid = 0;
    const invalidRows = [];
    const values = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
        const v = rows[i]?.[key];
        if (typeof v === "number" && Number.isFinite(v))
            values[i] = v;
        else {
            values[i] = null;
            if (v === null || v === undefined || (typeof v === "number" && Number.isNaN(v)))
                missing++;
            else {
                invalid++;
                invalidRows.push(i);
            }
        }
    }
    return { values, missing, invalid, invalidRows };
}
export function checkRows(rows, opts) {
    const issues = [];
    if (!Array.isArray(rows))
        return [{ level: "error", message: "`data` must be an array of rows." }];
    if (rows.length === 0)
        return [{ level: "error", message: "No data to display." }];
    if (opts.requireValues !== false && opts.valueKeys.length === 0)
        return [{ level: "error", message: "No series to draw. Pass at least one key." }];
    const blank = rows.filter((r) => r == null || typeof r !== "object").length;
    if (blank)
        return [{ level: "error", message: `${plural(blank, "row")} ${blank === 1 ? "is" : "are"} empty (null or not an object). Remove ${blank === 1 ? "it" : "them"} before charting.` }];
    if (opts.xKey && !rows.some((r) => r && r[opts.xKey] !== undefined)) {
        issues.push({ level: "error", message: `No row has the x key "${opts.xKey}".` });
    }
    for (const key of opts.valueKeys) {
        const present = rows.some((r) => r && key in r);
        if (!present) {
            issues.push({ level: "error", message: `No row has the key "${key}".` });
            continue;
        }
        const c = column(rows, key);
        if (c.invalid) {
            const sample = c.invalidRows
                .slice(0, 3)
                .map((i) => {
                const v = rows[i][key];
                if (typeof v === "number")
                    return Number.isNaN(v) ? "not a number" : v > 0 ? "infinite" : "−infinite";
                return JSON.stringify(v);
            })
                .join(", ");
            issues.push({
                level: "error",
                message: `"${key}" has ${plural(c.invalid, "non-numeric value")} (${sample}${c.invalid > 3 ? ", …" : ""}). Convert to numbers before charting.`,
            });
        }
        if (c.missing && c.missing === rows.length) {
            issues.push({ level: "warning", ...localizedIssue(`"${key}" has no values.`, `« ${key} » ne contient aucune valeur.`, `„${key}“ enthält keine Werte.`) });
        }
        else if (c.missing && opts.allowMissing !== false) {
            issues.push({
                level: "note",
                ...localizedIssue(`"${key}": ${plural(c.missing, "missing value")}, shown as gaps.`, `« ${key} » : valeurs manquantes affichées comme des trous dans la courbe : ${c.missing}.`, `„${key}“: Fehlende Werte werden als Lücken angezeigt. Anzahl: ${c.missing}.`),
            });
        }
        else if (c.missing) {
            issues.push({
                level: "warning",
                ...localizedIssue(`"${key}": ${plural(c.missing, "missing value")} not drawn.`, `« ${key} » : valeurs manquantes ignorées : ${c.missing}.`, `„${key}“: Fehlende Werte werden ausgelassen. Anzahl: ${c.missing}.`),
            });
        }
    }
    let increasing = !!opts.xKey;
    if (opts.xKey) {
        let prev = -Infinity;
        for (const r of rows) {
            const v = r?.[opts.xKey];
            if (typeof v !== "number" || !(v > prev)) {
                increasing = false;
                break;
            }
            prev = v;
        }
    }
    if (opts.xKey && !increasing) {
        const seen = new Map();
        for (const r of rows) {
            const k = String(r?.[opts.xKey]);
            seen.set(k, (seen.get(k) ?? 0) + 1);
        }
        const dups = [...seen.entries()].filter(([, n]) => n > 1);
        if (dups.length) {
            issues.push({
                level: "warning",
                ...localizedIssue(`Duplicate ${opts.xKey} values: ${dups
                    .slice(0, 3)
                    .map(([k]) => `"${k}"`)
                    .join(", ")}${dups.length > 3 ? "…" : ""}. Each row is drawn separately; aggregate first if that is not intended.`, `Valeurs ${opts.xKey} en double : ${dups
                    .slice(0, 3)
                    .map(([k]) => `"${k}"`)
                    .join(", ")}${dups.length > 3 ? "…" : ""}. Chaque ligne est tracée séparément. Regroupez-les si nécessaire.`, `Doppelte ${opts.xKey}-Werte: ${dups
                    .slice(0, 3)
                    .map(([k]) => `"${k}"`)
                    .join(", ")}${dups.length > 3 ? "…" : ""}. Jede Zeile wird einzeln gezeichnet. Fassen Sie sie bei Bedarf zusammen.`),
            });
        }
    }
    if (opts.xKey) {
        const first = rows.find((r) => r?.[opts.xKey] != null)?.[opts.xKey];
        if (typeof first === "string" && DATE_LIKE.test(first.trim())) {
            const bad = [];
            for (const r of rows) {
                const v = r?.[opts.xKey];
                if (typeof v === "string" && DATE_LIKE.test(v.trim()) && parseDate(v) === null)
                    bad.push(v);
            }
            if (bad.length)
                issues.push({
                    level: "error",
                    message: `${plural(bad.length, `${opts.xKey} value`)} ${bad.length === 1 ? "is not a real date" : "are not real dates"} (${bad
                        .slice(0, 3)
                        .map((b) => `"${b}"`)
                        .join(", ")}). Use ISO dates such as 2026-03-01.`,
                });
        }
    }
    if (opts.maxSeries && opts.valueKeys.length > opts.maxSeries) {
        issues.push({
            level: "warning",
            ...localizedIssue(`${opts.valueKeys.length} series exceeds the ${opts.maxSeries}-colour palette; series after ${opts.maxSeries} are grey. Consider small multiples or grouping into "Other".`, `La palette a ${opts.maxSeries} couleurs pour ${opts.valueKeys.length} séries. Les séries après la ${opts.maxSeries}e sont grises. Envisagez des petits multiples ou un groupe « Autres ».`, `Die Palette hat ${opts.maxSeries} Farben für ${opts.valueKeys.length} Reihen. Reihen nach Nummer ${opts.maxSeries} sind grau. Verwenden Sie bei Bedarf kleine Mehrfachdiagramme oder eine Gruppe „Andere“.`),
        });
    }
    return issues;
}
export const hasError = (issues) => issues.some((i) => i.level === "error");
function realDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1)
        return false;
    return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}
const DATE_LIKE = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})(?:[T ]|$)/;
export const looksLikeDate = (value) => typeof value === "string" && DATE_LIKE.test(value.trim());
const YMD = /^(\d{4})([-/.])(\d{1,2})(?:\2(\d{1,2}))?(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;
const MDY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const ZONED = /(?:Z|GMT|UTC|[+-]\d{2}:?\d{2})\s*$/i;
export function parseDate(v) {
    if (v instanceof Date) {
        if (Number.isNaN(v.getTime()))
            return null;
        return Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes(), v.getSeconds(), v.getMilliseconds());
    }
    if (typeof v === "number")
        return Number.isFinite(v) ? v : null;
    if (typeof v !== "string" || !v.trim())
        return null;
    const s = v.trim();
    const ymd = YMD.exec(s);
    if (ymd) {
        const [, y, , m, d, hh, mm, ss, ms, zone] = ymd;
        const day = d ? Number(d) : 1;
        if (!realDate(Number(y), Number(m), day))
            return null;
        if (hh !== undefined && (Number(hh) > 23 || Number(mm) > 59 || Number(ss ?? 0) > 59))
            return null;
        const wall = Date.UTC(Number(y), Number(m) - 1, day, Number(hh ?? 0), Number(mm ?? 0), Number(ss ?? 0), Number((ms ?? "0").padEnd(3, "0")));
        if (!zone || zone.toUpperCase() === "Z")
            return wall;
        const sign = zone[0] === "-" ? -1 : 1;
        const digits = zone.slice(1).replace(":", "");
        return wall - sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2))) * 60000;
    }
    const us = MDY.exec(s);
    if (us)
        return realDate(Number(us[3]), Number(us[1]), Number(us[2])) ? Date.UTC(Number(us[3]), Number(us[1]) - 1, Number(us[2])) : null;
    const t = Date.parse(s);
    if (Number.isNaN(t))
        return null;
    return ZONED.test(s) ? t : parseDate(new Date(t));
}
export function sum(values) {
    let s = 0;
    for (const v of values)
        if (v !== null && Number.isFinite(v))
            s += v;
    return s;
}
export function extent(values) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of values) {
        if (v === null || v === undefined || !Number.isFinite(v))
            continue;
        if (v < lo)
            lo = v;
        if (v > hi)
            hi = v;
    }
    return lo === Infinity ? null : [lo, hi];
}
export function quantile(sorted, p) {
    if (!sorted.length)
        return NaN;
    const h = (sorted.length - 1) * p;
    const lo = Math.floor(h);
    const hi = Math.ceil(h);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
}
export function toCSV(columns, rows) {
    const cell = (v) => {
        if (v === null || v === undefined)
            return "";
        let s = v instanceof Date ? v.toISOString() : String(v);
        if (typeof v !== "number" && typeof v !== "bigint" && /^[=+\-@\t\r]/.test(s))
            s = `'${s}`;
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of rows)
        lines.push(columns.map((c) => cell(r[c.key])).join(","));
    return lines.join("\r\n");
}
