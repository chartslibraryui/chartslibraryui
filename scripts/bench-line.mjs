import { chromium } from "@playwright/test";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 600 } });
await p.goto(process.argv[2]); await p.waitForFunction(() => window.ChartsLibraryUI);
const out = [];
for (const n of [1000, 10000, 100000, 1000000]) { const runs = []; for (let k = 0; k < 3; k++) runs.push(await p.evaluate((n) => window.bench(n), n)); runs.sort((a, b) => a.ms - b.ms); out.push(runs[1]); }
console.log(JSON.stringify(out, null, 1)); await b.close();
