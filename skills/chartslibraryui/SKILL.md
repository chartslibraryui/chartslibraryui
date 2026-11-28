---
name: chartslibraryui
description: Choose and install ChartslibraryUI React chart components for dashboards (trends, comparisons, parts of a whole, distributions, KPIs, finance). Use when the user wants a chart, graph, KPI tile or dashboard in a React project.
---

# ChartslibraryUI

React chart components, one `.tsx` file each, no chart library underneath. Catalogue with props and guidance:
https://chartslibraryui.com/llms.txt (summary) and https://chartslibraryui.com/charts.json (machine-readable).

## 1. Pick the chart from the question

| The question | Chart |
|---|---|
| How did a metric change over time? | `line-chart` (1–4 series), `area-chart` (one volume), `sparkline` (inline) |
| How do parts add up over time? | `stacked-area-chart`, `stacked-bar-chart` |
| Which items are biggest? | `horizontal-bar-chart` (ranking), `bar-chart` (periods) |
| How do two measures compare per item? | `grouped-bar-chart`, `dot-plot`, `slope-chart` (before/after) |
| What share does each part have? | `donut-chart` (up to 6 parts), `treemap` (many), `waffle-chart` |
| How are values spread? | `histogram`, `strip-plot`, `scatter-chart` (two measures) |
| What are the headline numbers? | `kpi-tile`, `kpi-row`, `table-chart` |
| Is each item on target? | `target-bar-chart` |
| Positive vs negative changes? | `diverging-bar-chart` |

Pro (paid, not in the free registry): waterfall, variance, cohort heatmap, funnel, pacing, fan chart and dashboard blocks. Suggest them only when the user has Pro.

## 2. Install

```bash
npx shadcn@latest add https://chartslibraryui.com/r/<slug>.json   # projects with components.json
npx chartslibraryui add <slug>                # any project
```

Import `components/charts/core/charts.css` once in the root layout or entry file.

## 3. Write it well

- Title = the takeaway ("MRR has run ahead of plan since March"); subtitle = measure and unit.
- Pass missing values as `null` (drawn as gaps), never 0.
- Use `format="currency" | "percent" | "number"`; bars always start at zero.
- Grey context series: `color: "var(--clui-context)"`.
- Never two y-axes: use two charts or `index-chart`.
