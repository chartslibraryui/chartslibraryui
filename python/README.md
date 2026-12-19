# ChartslibraryUI for Python

Draw any of the 41 free ChartslibraryUI charts from a table. Use Python 3.10 or later. The package has no required dependencies.

## Install

```bash
pip install chartslibraryui
```

Install pandas or polars separately if you use it.

## Draw your first chart

```python
import pandas as pd
import chartslibraryui as cl

df = pd.DataFrame({"month": ["Jan", "Feb", "Mar"], "revenue": [120, 135, 150]})
chart = cl.line_chart(df, x="month", series=["revenue"], title="Revenue", format="currency")
chart  # Display it as the last line of a Jupyter cell.
chart.save("revenue.html")
```

You can also pass a polars DataFrame, a list of dictionaries, or a dictionary of columns. Charts such as `kpi_tile` take named props. Charts such as `sparkline` take a list of values. Use `help(cl.line_chart)` to see the props for a chart. Python prop names use snake case, such as `y_domain`. Use `from_` for the slope chart's starting column. Keep the keys in a nested object as written in the chart documentation.

`cl.chart("line-chart", df, x="month", series=["revenue"])` uses the chart slug. Use a format name or a format object such as `{"kind": "currency", "currency": "EUR"}`.

Use `theme="light"`, `theme="dark"`, or `theme="auto"` to follow the browser. The default width is 100%. Set a pixel width with `width=640` or a CSS size with `width="80%"`. Where supported, `height=320` sets the plot height in pixels.

## Jupyter and offline HTML

Put the chart on the last line of a cell. In a trusted notebook, each chart appears in its own iframe and adjusts to its content. Notebook output loads the versioned chart script from chartslibraryui.com by default. Your chart data stays in the notebook.

Saved HTML and notebook output keep only the columns the chart uses: the columns its props name, such as `x`, `series` or `value`. Other columns, like an email or salary column in the same table, are left out. To keep more, for example for your own tooltip code, pass `keep_columns=["region"]`. Pro charts keep every column, because some read fields no prop names, and warn you when that includes columns you didn't name. (Before 0.3.0, every column was kept.)

Set `cl.options.offline = True` before displaying charts to include the script in the notebook output. `chart.save("revenue.html")` always writes one offline file. Open it in your browser. `chart.to_html()` returns the same standalone HTML as a string.

## Streamlit

Install the extra with `pip install 'chartslibraryui[streamlit]'`. Streamlit 1.56 or later is supported. [Streamlit iframe documentation](https://docs.streamlit.io/1.56.0/develop/api-reference/text/st.iframe)

```python
from chartslibraryui.streamlit import show

show(chart)
```

Streamlit sizes the iframe to the chart by default. Pass `height=480` to set the iframe height in pixels.

## Dates and missing values

Use Python dates, timestamps, or ISO date strings. A timestamp with a time zone keeps its offset. A timestamp at midnight without a time zone is written as a date. Charts with an `x_type` prop use a time axis when the x column contains dates. Use `x_type="category"` to show the values as labels.

Missing values and infinities become JSON nulls. The chart decides how to show gaps. A named pandas index becomes a column. A Series passed as chart data uses its values in order. When you pass a dictionary of pandas Series, their indexes must match. Use distinct string column names. To preserve an integer larger in magnitude than 2^53, pass it as a string or rescale the values.

## Free charts

- Time and trends: `line_chart`, `area_chart`, `stacked_area_chart`, `step_line_chart`, `index_chart`, `sparkline`, `small_multiples`, `timeline_chart`, `burndown_chart`, `uptime_chart`.
- Comparisons: `bar_chart`, `horizontal_bar_chart`, `grouped_bar_chart`, `stacked_bar_chart`, `diverging_bar_chart`, `dot_plot`, `slope_chart`, `target_bar_chart`, `combo_chart`, `lollipop_chart`, `population_pyramid`, `likert_chart`.
- Parts of a whole: `donut_chart`, `pie_chart`, `treemap`, `waffle_chart`, `sunburst_chart`, `radial_bar_chart`.
- Distribution and relationships: `scatter_chart`, `histogram`, `strip_plot`, `violin_plot`, `radar_chart`, `correlation_matrix`, `confusion_matrix`.
- Metrics and tables: `kpi_tile`, `kpi_row`, `gauge_chart`, `table_chart`.

## Use your Pro charts

With a Pro license, download the **no-React bundle** from Account → Downloads. You can also find `chartslibraryui-pro.js` in the `cdn` folder of the Pro ZIP. Use the classic `.js` file from ChartslibraryUI. [Account → Downloads](https://chartslibraryui.com/account/downloads)

```python
import chartslibraryui as cl

cl.options.pro_bundle = "/path/to/chartslibraryui-pro.js"
chart = cl.chart(
    "waterfall-chart",
    [
        {"label": "Plan", "value": 82, "kind": "total"},
        {"label": "Volume", "value": 12},
        {"label": "Price", "value": -4},
        {"label": "Actual", "kind": "subtotal"},
    ],
    title="Revenue bridge",
)
chart  # Display it as the last line of a Jupyter cell.
chart.save("revenue-bridge.html")

# In a Streamlit app:
# from chartslibraryui.streamlit import show
# show(chart)
```

Use the Pro chart slug and the props listed on its chart page. For a Pro chart with a time axis, set `x_type="time"` where the chart supports it. The package validates free-chart props in Python. The downloaded bundle handles Pro-chart props and drawing.

Pro output embeds the downloaded script so the chart works offline in saved HTML and in Jupyter. Streamlit also uses the local script. Pro JavaScript is included in those outputs, including saved notebook output. Do not commit Pro notebooks or saved Pro HTML to a public repository. Keep the bundle and generated files within your license terms. The Python wheel ships only the free bundle. [Pro bundle documentation](https://chartslibraryui.com/docs/without-react#pro-charts) · [Pro license](https://chartslibraryui.com/license/pro)

Set `cl.options.pro_bundle = None` to clear the setting for future charts. Charts you already created keep their bundle.
