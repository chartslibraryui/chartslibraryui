# ChartslibraryUI

[ChartslibraryUI](https://chartslibraryui.com) is a chart library for React, JavaScript and Python with 74 chart types.
This repository includes 41 free charts under the [MIT license](./LICENSE). The other 33 are [Pro](https://chartslibraryui.com/pricing).

```sh
npm install chartslibraryui
```

[Python and other installation options](#install) · [Browse the charts](https://chartslibraryui.com/charts)

[![Line chart comparing monthly recurring revenue with the plan](./.github/assets/line-chart.png)](https://chartslibraryui.com/charts/line-chart)

<p align="center">
  <a href="https://github.com/chartslibraryui/chartslibraryui/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/chartslibraryui/chartslibraryui/actions/workflows/test.yml/badge.svg?branch=main"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-111111?style=flat-square"></a>
  <a href="https://www.npmjs.com/package/chartslibraryui"><img alt="npm version" src="https://img.shields.io/npm/v/chartslibraryui?style=flat-square&color=111111"></a>
  <a href="https://pypi.org/project/chartslibraryui/"><img alt="PyPI version" src="https://img.shields.io/pypi/v/chartslibraryui?style=flat-square&color=111111"></a>
  <a href="https://chartslibraryui.com/docs/installation"><img alt="shadcn registry" src="https://img.shields.io/badge/shadcn-registry-111111?style=flat-square"></a>
  <img alt="React 18 and 19" src="https://img.shields.io/badge/React-18%20%7C%2019-111111?style=flat-square">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-111111?style=flat-square">
  <img alt="41 free charts" src="https://img.shields.io/badge/free%20charts-41-2f6bff?style=flat-square">
  <a href="https://github.com/chartslibraryui/chartslibraryui/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/chartslibraryui/chartslibraryui?style=flat-square&color=111111"></a>
</p>

<p align="center">
  <a href="https://chartslibraryui.com"><b>Website</b></a>
  &nbsp;·&nbsp;
  <a href="https://chartslibraryui.com/charts"><b>Browse charts</b></a>
  &nbsp;·&nbsp;
  <a href="https://chartslibraryui.com/docs"><b>Docs</b></a>
  &nbsp;·&nbsp;
  <a href="#install"><b>Install</b></a>
  &nbsp;·&nbsp;
  <a href="https://chartslibraryui.com/pricing"><b>Pro</b></a>
</p>

## Showcase

Recorded from [chartslibraryui.com](https://chartslibraryui.com); light or dark follows your GitHub theme. Items marked <sup>Pro</sup> are part of [ChartslibraryUI Pro](https://chartslibraryui.com/pricing); everything else installs from here for free.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/line-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/line-chart-dark.png">
<img alt="Line chart: Trends over time for one to four series, with gaps for missing data and marked forecasts." src="./.github/assets/showcase/line-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/line-chart"><b>Line chart</b></a><br>
<sub>Trends over time for one to four series, with gaps for missing data and marked forecasts.</sub>
</td>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/waterfall-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/waterfall-chart-dark.png">
<img alt="Waterfall chart: A bridge from one total to another, with computed subtotals and a warning when a total doesn't match." src="./.github/assets/showcase/waterfall-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/waterfall-chart"><b>Waterfall chart</b></a> <sup><a href="https://chartslibraryui.com/pricing">Pro</a></sup><br>
<sub>A bridge from one total to another, with computed subtotals and a warning when a total doesn't match.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/stacked-area-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/stacked-area-chart-dark.png">
<img alt="Stacked area chart: A total over time and what it's made of, in absolute terms or as 100% shares." src="./.github/assets/showcase/stacked-area-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/stacked-area-chart"><b>Stacked area chart</b></a><br>
<sub>A total over time and what it's made of, in absolute terms or as 100% shares.</sub>
</td>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/cohort-heatmap"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/cohort-heatmap-dark.png">
<img alt="Cohort heatmap: Retention by cohort with incomplete cohorts left blank and a size-weighted average." src="./.github/assets/showcase/cohort-heatmap-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/cohort-heatmap"><b>Cohort heatmap</b></a> <sup><a href="https://chartslibraryui.com/pricing">Pro</a></sup><br>
<sub>Retention by cohort with incomplete cohorts left blank and a size-weighted average.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/horizontal-bar-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/horizontal-bar-chart-dark.png">
<img alt="Horizontal bar chart: Ranked bars with readable labels, the default for comparing items." src="./.github/assets/showcase/horizontal-bar-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/horizontal-bar-chart"><b>Horizontal bar chart</b></a><br>
<sub>Ranked bars with readable labels, the default for comparing items.</sub>
</td>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/donut-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/donut-chart-dark.png">
<img alt="Donut chart: One whole in up to six parts, with the total in the middle and a value legend." src="./.github/assets/showcase/donut-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/donut-chart"><b>Donut chart</b></a><br>
<sub>One whole in up to six parts, with the total in the middle and a value legend.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/kpi-row"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/kpi-row-dark.png">
<img alt="KPI row: A responsive row of KPI tiles that wraps cleanly." src="./.github/assets/showcase/kpi-row-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/kpi-row"><b>KPI row</b></a><br>
<sub>A responsive row of KPI tiles that wraps cleanly.</sub>
</td>
<td width="50%" valign="top">
<a href="https://chartslibraryui.com/charts/combo-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/combo-chart-dark.png">
<img alt="Combo chart: Two measures in different units: stacked panels sharing one x axis, or one panel with two y axes." src="./.github/assets/showcase/combo-chart-light.png" width="100%">
</picture></a>
<br><a href="https://chartslibraryui.com/charts/combo-chart"><b>Combo chart</b></a><br>
<sub>Two measures in different units: stacked panels sharing one x axis, or one panel with two y axes.</sub>
</td>
</tr>
</table>

### All 74 charts

<a href="https://chartslibraryui.com/charts"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/gallery-dark.png">
<img alt="All 74 ChartslibraryUI charts in one picture: 41 free charts and 33 Pro charts." src="./.github/assets/gallery-light.png" width="100%">
</picture></a>

## Contents

- [Why ChartslibraryUI](#why-chartslibraryui)
- [Install](#install)
- [Usage](#usage)
- [Use it with AI tools](#use-it-with-ai-tools)
- [Charts](#charts)
- [Guides](#guides)
- [ChartslibraryUI Pro](#chartslibraryui-pro)
- [Contributing](#contributing)
- [License](#license)

## Why ChartslibraryUI

- **Built for dashboards.** Charts for the questions dashboards actually answer: is it on plan, what changed, what drives the gap, how is it spread.
- **Honest by default.** Gaps for missing data instead of invented zeros, partial periods and forecasts marked as such, bars that always start at zero, and titles written as the takeaway.
- **One file each.** A chart is a single `.tsx` file plus a small shared `core/`. No D3, no Recharts, no chart library to learn or upgrade.
- **Light and dark.** Every chart follows a `dark` class or `data-theme="dark"` on any ancestor; colours are CSS variables you can retheme.
- **Accessible.** Keyboard navigation between data points, a table view for every chart, screen-reader summaries, colour never the only cue, and `prefers-reduced-motion` respected.
- **Tooling included.** Tooltips, crosshair, CSV export, number and currency formatting, responsive sizing.
- **AI-ready.** `llms.txt`, a machine-readable catalogue and an [agent skill](./skills/chartslibraryui/SKILL.md) so Claude Code, Cursor or Codex pick the right chart.

## Install

| You use | Install | Guide |
|---|---|---|
| React 18 or 19 | `npm install chartslibraryui` | [Installation](https://chartslibraryui.com/docs/installation) |
| React, and you want to edit the charts | `npx chartslibraryui add line-chart` | [Installation](https://chartslibraryui.com/docs/installation) |
| HTML, Vue, Angular, Svelte, Django, Rails | One script tag | [Without React](https://chartslibraryui.com/docs/without-react) |
| Python: Jupyter, Streamlit, HTML reports | `pip install chartslibraryui` | [Python](https://chartslibraryui.com/docs/python) |

### React package

```tsx
import { LineChart } from "chartslibraryui";
import "chartslibraryui/styles.css";
```

### React source files

Add the source of a chart to your project when you want to change it. TypeScript is recommended. Tailwind is not required.

**shadcn CLI** (projects with a `components.json`; not a shadcn project? Don't run `shadcn init`, see [Add to an existing app](https://chartslibraryui.com/docs/existing-app)):

```bash
npx shadcn@latest add https://chartslibraryui.com/r/line-chart.json
```

**chartslibraryui CLI** (any project):

```bash
npx chartslibraryui add line-chart bar-chart
```

**Copy and paste:** copy [`charts/core/`](./charts/core) and any chart file into `components/charts/`.

Then import the theme once, in your root layout or entry file:

```tsx
import "@/components/charts/core/charts.css";
```

Full guide: [chartslibraryui.com/docs/installation](https://chartslibraryui.com/docs/installation).

**Updating:** the second line of each file names its version. Run `npx chartslibraryui update <chart>` (or `--all`): it keeps your edits and stops on conflicts. Preview with `--dry-run`. See [Upgrading](https://chartslibraryui.com/docs/upgrading) and the [changelog](https://chartslibraryui.com/changelog).

## Usage

This example uses the source files. With the npm package, import from `chartslibraryui` instead.

```tsx
import { LineChart } from "@/components/charts/line-chart";

const rows = [
  { month: "Jan", mrr: 1_820_000, plan: 1_800_000 },
  { month: "Feb", mrr: 1_910_000, plan: 1_860_000 },
  { month: "Mar", mrr: null, plan: 1_920_000 }, // missing: drawn as a gap, not a zero
];

export function Revenue() {
  return (
    <LineChart
      title="MRR is tracking above plan"
      subtitle="Monthly recurring revenue, USD"
      data={rows}
      x="month"
      series={[
        { key: "mrr", label: "MRR" },
        { key: "plan", label: "Plan", color: "var(--clui-context)", dashed: true },
      ]}
      format="currency"
      zero={false}
    />
  );
}
```

Every chart page on [the website](https://chartslibraryui.com/charts) has live examples, props, the data shape, and when (not) to use it.

## Use it with AI tools

- [`llms.txt`](https://chartslibraryui.com/llms.txt) and [`charts.json`](https://chartslibraryui.com/charts.json) describe every chart, its props and when to use it.
- The [agent skill](./skills/chartslibraryui/SKILL.md) teaches Claude Code, Cursor or Codex to choose a chart and install it. Copy `skills/chartslibraryui` into `.claude/skills/` (or your agent's skills folder).
- **MCP server:** `https://chartslibraryui.com/api/mcp` (Streamable HTTP, free, no sign-in). Tools: `show_chart` (draws your rows as a chart in the chat), `search_charts`, `list_charts`, `get_chart`, `get_source`, `get_changelog`, `get_setup`. Setup for Claude Code, Cursor, VS Code and Codex: [chartslibraryui.com/docs/mcp](https://chartslibraryui.com/docs/mcp). Free charts also work in the [ChatGPT plugin](https://chatgpt.com/plugins/plugin_asdk_app_6b0dd95eb11081918133c905e5c68185) and from the [Claude directory](https://claude.ai/directory/chartslibraryui). Listed in the official MCP Registry as `com.chartslibraryui/charts`.
- Guide: [chartslibraryui.com/docs/ai-agents](https://chartslibraryui.com/docs/ai-agents).

<a href="https://serverdex.io/server/com-chartslibraryui-charts?utm_source=badge"><img src="https://serverdex.io/brand/badge.svg" alt="ChartslibraryUI — listed on Serverdex" width="123" height="40" loading="lazy"></a>
<a href="https://mcprush.com/to/chartslibraryui-mcp?ref=badge"><img src="https://mcprush.com/badge/chartslibraryui-mcp/score.svg" alt="ChartslibraryUI MCP on mcprush" height="40" loading="lazy"></a>

## Charts

41 free charts, grouped by what they show. [Browse them live →](https://chartslibraryui.com/charts)

### Trend

| Chart | What it's for | File |
|---|---|---|
| [Line chart](https://chartslibraryui.com/charts/line-chart) | Trends over time for one to four series, with gaps for missing data and marked forecasts. | [`line-chart.tsx`](./charts/line-chart.tsx) |
| [Area chart](https://chartslibraryui.com/charts/area-chart) | A line with a light wash to zero, for volume over time. | [`area-chart.tsx`](./charts/area-chart.tsx) |
| [Stacked area chart](https://chartslibraryui.com/charts/stacked-area-chart) | A total over time and what it's made of, in absolute terms or as 100% shares. | [`stacked-area-chart.tsx`](./charts/stacked-area-chart.tsx) |
| [Step line chart](https://chartslibraryui.com/charts/step-line-chart) | Values that change on a date and hold: prices, rates, headcount. | [`step-line-chart.tsx`](./charts/step-line-chart.tsx) |
| [Index chart](https://chartslibraryui.com/charts/index-chart) | Measures in different units rebased to 100, so growth compares on one honest axis. | [`index-chart.tsx`](./charts/index-chart.tsx) |
| [Sparkline](https://chartslibraryui.com/charts/sparkline) | A word-sized trend for tiles, tables and inline text. | [`sparkline.tsx`](./charts/sparkline.tsx) |
| [Small multiples](https://chartslibraryui.com/charts/small-multiples) | One small chart per group on a shared scale, instead of a ten-colour spaghetti chart. | [`small-multiples.tsx`](./charts/small-multiples.tsx) |
| [Timeline chart](https://chartslibraryui.com/charts/timeline-chart) | Events and milestones on one time axis, in lanes, with names that never overlap. | [`timeline-chart.tsx`](./charts/timeline-chart.tsx) |

### Comparison

| Chart | What it's for | File |
|---|---|---|
| [Bar chart](https://chartslibraryui.com/charts/bar-chart) | Columns for one measure across periods or categories, always from zero. | [`bar-chart.tsx`](./charts/bar-chart.tsx) |
| [Horizontal bar chart](https://chartslibraryui.com/charts/horizontal-bar-chart) | Ranked bars with readable labels, the default for comparing items. | [`horizontal-bar-chart.tsx`](./charts/horizontal-bar-chart.tsx) |
| [Grouped bar chart](https://chartslibraryui.com/charts/grouped-bar-chart) | Two to four measures side by side per category. | [`grouped-bar-chart.tsx`](./charts/grouped-bar-chart.tsx) |
| [Stacked bar chart](https://chartslibraryui.com/charts/stacked-bar-chart) | Totals and their parts, with negatives stacked below zero. | [`stacked-bar-chart.tsx`](./charts/stacked-bar-chart.tsx) |
| [Diverging bar chart](https://chartslibraryui.com/charts/diverging-bar-chart) | Positive and negative changes either side of zero, coloured by business direction. | [`diverging-bar-chart.tsx`](./charts/diverging-bar-chart.tsx) |
| [Dot plot](https://chartslibraryui.com/charts/dot-plot) | Many items on one scale, optionally against a comparison, with no zero required. | [`dot-plot.tsx`](./charts/dot-plot.tsx) |
| [Slope chart](https://chartslibraryui.com/charts/slope-chart) | Two points in time per item, where both change and rank matter. | [`slope-chart.tsx`](./charts/slope-chart.tsx) |
| [Lollipop chart](https://chartslibraryui.com/charts/lollipop-chart) | A ranked list drawn as thin stems with a dot at each value, lighter than bars. | [`lollipop-chart.tsx`](./charts/lollipop-chart.tsx) |
| [Radar chart](https://chartslibraryui.com/charts/radar-chart) | A profile of several measures on one scale, for one to three items. | [`radar-chart.tsx`](./charts/radar-chart.tsx) |
| [Likert chart](https://chartslibraryui.com/charts/likert-chart) | Survey answers as diverging stacked bars centred on neutral, with a net score per row. NPS-ready. | [`likert-chart.tsx`](./charts/likert-chart.tsx) |

### Composition

| Chart | What it's for | File |
|---|---|---|
| [Donut chart](https://chartslibraryui.com/charts/donut-chart) | One whole in up to six parts, with the total in the middle and a value legend. | [`donut-chart.tsx`](./charts/donut-chart.tsx) |
| [Pie chart](https://chartslibraryui.com/charts/pie-chart) | Two to five parts of one whole, with a value-and-share legend. | [`pie-chart.tsx`](./charts/pie-chart.tsx) |
| [Treemap](https://chartslibraryui.com/charts/treemap) | Many parts of one whole, sized by area and optionally grouped. | [`treemap.tsx`](./charts/treemap.tsx) |
| [Waffle chart](https://chartslibraryui.com/charts/waffle-chart) | A countable part-to-whole: one square is one percent. | [`waffle-chart.tsx`](./charts/waffle-chart.tsx) |
| [Sunburst chart](https://chartslibraryui.com/charts/sunburst-chart) | A total broken down two or three levels deep, drawn as rings from the centre out. | [`sunburst-chart.tsx`](./charts/sunburst-chart.tsx) |

### Distribution

| Chart | What it's for | File |
|---|---|---|
| [Scatter chart](https://chartslibraryui.com/charts/scatter-chart) | The relationship between two measures, with groups, bubbles, quadrants and a trend line. | [`scatter-chart.tsx`](./charts/scatter-chart.tsx) |
| [Histogram](https://chartslibraryui.com/charts/histogram) | The shape of one distribution, with automatic binning and a median marker. | [`histogram.tsx`](./charts/histogram.tsx) |
| [Strip plot](https://chartslibraryui.com/charts/strip-plot) | Every observation visible by group, with the median marked. | [`strip-plot.tsx`](./charts/strip-plot.tsx) |
| [Population pyramid](https://chartslibraryui.com/charts/population-pyramid) | Two distributions back to back on one shared scale, such as headcount by age and gender. | [`population-pyramid.tsx`](./charts/population-pyramid.tsx) |
| [Box plot](https://chartslibraryui.com/charts/box-plot) | Median, quartiles, whiskers and every outlier per group, with n printed. | [`box-plot.tsx`](./charts/box-plot.tsx) |
| [Violin plot](https://chartslibraryui.com/charts/violin-plot) | The shape of a distribution per group, with median and middle half inside; shows two peaks a box plot hides. | [`violin-plot.tsx`](./charts/violin-plot.tsx) |
| [Correlation matrix](https://chartslibraryui.com/charts/correlation-matrix) | How strongly each pair of metrics moves together, from -1 to +1, computed from your raw rows. | [`correlation-matrix.tsx`](./charts/correlation-matrix.tsx) |

### KPIs & tables

| Chart | What it's for | File |
|---|---|---|
| [KPI tile](https://chartslibraryui.com/charts/kpi-tile) | A headline number with its comparison, direction-aware colour and an optional sparkline. | [`kpi-tile.tsx`](./charts/kpi-tile.tsx) |
| [KPI row](https://chartslibraryui.com/charts/kpi-row) | A responsive row of KPI tiles that wraps cleanly. | [`kpi-row.tsx`](./charts/kpi-row.tsx) |
| [Target bar chart](https://chartslibraryui.com/charts/target-bar-chart) | Progress against a target per item: bar, target tick and attainment in words. | [`target-bar-chart.tsx`](./charts/target-bar-chart.tsx) |
| [Combo chart](https://chartslibraryui.com/charts/combo-chart) | Two measures in different units: stacked panels sharing one x axis, or one panel with two y axes. | [`combo-chart.tsx`](./charts/combo-chart.tsx) |
| [Table chart](https://chartslibraryui.com/charts/table-chart) | A sortable, searchable table with inline bars, coloured deltas, sparklines and paging. | [`table-chart.tsx`](./charts/table-chart.tsx) |
| [Gauge chart](https://chartslibraryui.com/charts/gauge-chart) | One number on a half-circle scale against a fixed limit, with an optional target. | [`gauge-chart.tsx`](./charts/gauge-chart.tsx) |
| [Radial bar chart](https://chartslibraryui.com/charts/radial-bar-chart) | Progress toward a few goals as concentric rings, each filled to its share of the goal. | [`radial-bar-chart.tsx`](./charts/radial-bar-chart.tsx) |

### Forecasting

| Chart | What it's for | File |
|---|---|---|
| [Burndown chart](https://chartslibraryui.com/charts/burndown-chart) | Work remaining (or done) against the ideal pace, with the finish projected from the pace so far. | [`burndown-chart.tsx`](./charts/burndown-chart.tsx) |

### Grids & calendars

| Chart | What it's for | File |
|---|---|---|
| [Heatmap](https://chartslibraryui.com/charts/heatmap) | A grid coloured by value, sequential or diverging, with missing cells hatched. | [`heatmap.tsx`](./charts/heatmap.tsx) |
| [Confusion matrix](https://chartslibraryui.com/charts/confusion-matrix) | Actual vs predicted classes for a classifier, with recall per row, precision per column and accuracy. | [`confusion-matrix.tsx`](./charts/confusion-matrix.tsx) |
| [Uptime chart](https://chartslibraryui.com/charts/uptime-chart) | Status-page bars per service per day, operational, degraded or down, with uptime and an SLO target. | [`uptime-chart.tsx`](./charts/uptime-chart.tsx) |

## Guides

How each chart type works, when to use it and how to build one:

- [React Org Chart (OrgChart): Free Components Compared](https://chartslibraryui.com/guides/react-org-chart)
- [Free React Gantt chart components compared](https://chartslibraryui.com/guides/react-gantt-chart)
- [Make interactive charts from your data in Claude and ChatGPT](https://chartslibraryui.com/guides/interactive-charts-claude-chatgpt)
- [shadcn Combo Chart: Bars and a Line Without a Dual Axis](https://chartslibraryui.com/guides/shadcn-combo-chart)
- [shadcn Candlestick Chart: OHLC Prices in a shadcn Project](https://chartslibraryui.com/guides/shadcn-candlestick-chart)
- [shadcn Waterfall Chart: Pitfalls and How to Install One](https://chartslibraryui.com/guides/shadcn-waterfall-chart)
- [shadcn Sankey Chart: What to Check and How to Install One](https://chartslibraryui.com/guides/shadcn-sankey-chart)
- [shadcn Cohort Chart: Retention Heatmap or Curves](https://chartslibraryui.com/guides/shadcn-cohort-chart)
- [shadcn Heatmap Chart: When to Use One and How to Install It](https://chartslibraryui.com/guides/shadcn-heatmap-chart)
- [shadcn Histogram: Bins, Pitfalls and a Free Component](https://chartslibraryui.com/guides/shadcn-histogram)
- [shadcn Gauge Chart: When to Use a Gauge, and a Free One](https://chartslibraryui.com/guides/shadcn-gauge-chart)
- [shadcn Funnel Chart: Step and Overall Conversion](https://chartslibraryui.com/guides/shadcn-funnel-chart)
- [shadcn Treemap: When to Use One, and a Free Treemap](https://chartslibraryui.com/guides/shadcn-treemap)
- [Python Treemap: Plotly, Squarify or ChartslibraryUI](https://chartslibraryui.com/guides/python-treemap)
- [JSON to Chart: Turn JSON Into a Chart (HTML, React, Python)](https://chartslibraryui.com/guides/json-to-chart)
- [Strip Chart: How to Make One in Excel, React or Python](https://chartslibraryui.com/guides/strip-chart)
- [Cohort Retention Heatmap: How to Read and Build One](https://chartslibraryui.com/guides/cohort-retention-heatmap)
- [Streamlit Funnel Chart: Two Ways to Show Conversion](https://chartslibraryui.com/guides/streamlit-funnel-chart)
- [JavaScript Funnel Chart: 6 Libraries Compared, With Code](https://chartslibraryui.com/guides/javascript-funnel-chart)
- [Price Volume Mix Analysis: Formulas, Example, Bridge Chart](https://chartslibraryui.com/guides/price-volume-mix-analysis)
- [Football Field Chart: Valuation Summary in Excel and React](https://chartslibraryui.com/guides/football-field-chart)
- [Bullet Chart: What It Is and How to Make One (Excel, React)](https://chartslibraryui.com/guides/bullet-chart)
- [Dumbbell Chart: When to Use It, Excel Steps and React Code](https://chartslibraryui.com/guides/dumbbell-chart)
- [Slope Chart: What It Is and How to Make One (Excel, React)](https://chartslibraryui.com/guides/slope-chart)
- [Waffle Chart: What It Is and How to Make One (Excel, React)](https://chartslibraryui.com/guides/waffle-chart)
- [Small Multiples: Examples, Excel Steps and Free React Code](https://chartslibraryui.com/guides/small-multiples)
- [Fan Chart: What It Is and How to Make One (Excel, React)](https://chartslibraryui.com/guides/fan-chart)
- [Break-Even Chart (Breakeven Chart) in Excel and React](https://chartslibraryui.com/guides/break-even-chart)
- [Variance Chart Explained: How to Make One in Excel or React](https://chartslibraryui.com/guides/variance-chart)

Building dashboards:

- [Fintech dashboard in React: payments and lending charts](https://chartslibraryui.com/guides/fintech-dashboard-react)
- [Crypto and trading dashboard in React: candlesticks and P&L](https://chartslibraryui.com/guides/crypto-trading-dashboard-react)
- [Marketing analytics dashboard in React: CAC, ROAS, funnels](https://chartslibraryui.com/guides/marketing-analytics-dashboard-react)
- [Build a dashboard from Postgres in React (Next.js)](https://chartslibraryui.com/guides/postgres-dashboard-react)
- [Build a React dashboard from Snowflake (Next.js)](https://chartslibraryui.com/guides/snowflake-dashboard-react)
- [Build a React dashboard from BigQuery (Next.js)](https://chartslibraryui.com/guides/bigquery-dashboard-react)
- [Product Analytics Dashboard: 8 Charts and a React Example](https://chartslibraryui.com/guides/product-analytics-dashboard-react)
- [Build a Stripe revenue dashboard in React (MRR, churn)](https://chartslibraryui.com/guides/stripe-dashboard-react)
- [Turn a Google Sheet into a live dashboard (React or HTML)](https://chartslibraryui.com/guides/google-sheets-dashboard)
- [Accessible React charts: which library to choose](https://chartslibraryui.com/guides/accessible-react-charts)
- [React Chart Performance: Which Library for 100,000 Points](https://chartslibraryui.com/guides/react-charts-large-data)
- [Copy-paste React charts with no chart library](https://chartslibraryui.com/guides/copy-paste-react-charts)
- [13 Best React Chart Libraries for Dashboards (2027)](https://chartslibraryui.com/guides/best-react-chart-libraries-2027)
- [Best Free Chart Libraries for Finance Dashboards (2027)](https://chartslibraryui.com/guides/best-react-charts-for-finance-dashboards-2027)
- [Best shadcn Chart Components (2027): 8 Options](https://chartslibraryui.com/guides/best-shadcn-chart-components-2027)
- [Best Charts for a SaaS Metrics Dashboard: MRR, Churn, NRR](https://chartslibraryui.com/guides/best-charts-for-saas-metrics-dashboards-2027)
- [The best chart library for AI coding agents](https://chartslibraryui.com/guides/best-chart-library-for-ai-coding-agents-2027)
- [Data Visualization in the Age of AI: Trust Is the Hard Part](https://chartslibraryui.com/guides/data-visualization-in-the-age-of-ai)
- [How to Make an AI-Built Dashboard Look Professional](https://chartslibraryui.com/guides/make-ai-built-dashboards-look-professional)
- [Build a React Dashboard with Claude Code or Cursor](https://chartslibraryui.com/guides/build-a-dashboard-with-claude-code)
- [MCP Servers for Charts: The Best Ones Compared](https://chartslibraryui.com/guides/best-chart-mcp-servers-2027)
- [Better Charts in Lovable, Bolt and v0: How to Add Them](https://chartslibraryui.com/guides/charts-in-lovable-bolt-v0)
- [Recharts Waterfall Chart: Why It Breaks Below Zero](https://chartslibraryui.com/guides/recharts-waterfall-chart-negative-values)
- [Chart.js vs Highcharts: License, Features, When to Use Each](https://chartslibraryui.com/guides/chartjs-vs-highcharts)
- [SciChart Alternatives for Large and Real-Time Data](https://chartslibraryui.com/guides/scichart-alternatives)
- [amCharts Alternatives: Free and Paid Options](https://chartslibraryui.com/guides/amcharts-alternatives)
- [D3.js Alternatives: Easier Ways to Make Charts](https://chartslibraryui.com/guides/d3-alternatives)
- [Budget vs Actual Chart: How to Make One in Excel or React](https://chartslibraryui.com/guides/budget-vs-actual-chart)
- [Budget vs Actual Dashboard: shadcn/ui vs ChartslibraryUI](https://chartslibraryui.com/guides/budget-vs-actual-shadcn-vs-chartslibraryui)
- [Highcharts Alternatives: 7 Free and Paid Options (2027)](https://chartslibraryui.com/guides/highcharts-alternatives-react)
- [ApexCharts Alternatives: 7 Free and Paid Options (2027)](https://chartslibraryui.com/guides/apexcharts-alternatives)
- [Charts in Appsmith with a custom widget](https://chartslibraryui.com/guides/charts-in-appsmith)
- [Charts in Evidence reports](https://chartslibraryui.com/guides/charts-in-evidence)

## ChartslibraryUI Pro

[Pro](https://chartslibraryui.com/pricing) adds 33 analytical and financial charts and dashboard blocks, delivered as source under a commercial license:

[Waterfall chart](https://chartslibraryui.com/charts/waterfall-chart) · [Variance chart](https://chartslibraryui.com/charts/variance-chart) · [Variance trend](https://chartslibraryui.com/charts/variance-trend-chart) · [Bullet chart](https://chartslibraryui.com/charts/bullet-chart) · [Football field](https://chartslibraryui.com/charts/football-field-chart) · [Pareto chart](https://chartslibraryui.com/charts/pareto-chart) · [Actual vs forecast](https://chartslibraryui.com/charts/actual-vs-forecast-chart) · [Fan chart](https://chartslibraryui.com/charts/fan-chart) · [Pacing chart](https://chartslibraryui.com/charts/pacing-chart) · [Cohort heatmap](https://chartslibraryui.com/charts/cohort-heatmap) · [Calendar heatmap](https://chartslibraryui.com/charts/calendar-heatmap) · [Streamgraph](https://chartslibraryui.com/charts/streamgraph) · [Candlestick chart](https://chartslibraryui.com/charts/candlestick-chart) · [Dumbbell chart](https://chartslibraryui.com/charts/dumbbell-chart) · [Funnel chart](https://chartslibraryui.com/charts/funnel-chart) · [Sankey chart](https://chartslibraryui.com/charts/sankey-chart) · [Mix shift chart](https://chartslibraryui.com/charts/mix-shift-chart) · [Budget vs actual board](https://chartslibraryui.com/charts/budget-vs-actual-board) · [SaaS metrics board](https://chartslibraryui.com/charts/saas-metrics-board) · [P&L summary](https://chartslibraryui.com/charts/pnl-summary) · [Bump chart](https://chartslibraryui.com/charts/bump-chart) · [Marimekko chart](https://chartslibraryui.com/charts/marimekko-chart) · [Gantt chart](https://chartslibraryui.com/charts/gantt-chart) · [Ridgeline plot](https://chartslibraryui.com/charts/ridgeline-plot) · [Retention curve](https://chartslibraryui.com/charts/retention-curve) · [Runway chart](https://chartslibraryui.com/charts/runway-chart) · [Break-even chart](https://chartslibraryui.com/charts/break-even-chart) · [Control chart](https://chartslibraryui.com/charts/control-chart) · [Concentration curve](https://chartslibraryui.com/charts/concentration-curve) · [ROC curve](https://chartslibraryui.com/charts/roc-curve) · [Cumulative flow diagram](https://chartslibraryui.com/charts/cumulative-flow-chart) · [Chord diagram](https://chartslibraryui.com/charts/chord-chart) · [Org chart](https://chartslibraryui.com/charts/org-chart)

One-time payment, no subscription. Pro code is not in this repository.

## Contributing

Pull requests are welcome. We apply accepted changes to the upstream source and credit the author in the release. See [CONTRIBUTING.md](./CONTRIBUTING.md) to run tests or report a bug.

## License

The charts in this repository are [MIT](./LICENSE). ChartslibraryUI Pro is licensed separately: see [chartslibraryui.com/license](https://chartslibraryui.com/license).
