"""Optional Streamlit display helper."""
from __future__ import annotations

from ._html import Chart


def show(chart: Chart, height: int | None = None) -> None:
    """Display a chart with Streamlit 1.56 or newer; height is in pixels."""
    if height is not None and (type(height) is not int or height <= 0):
        raise ValueError("Streamlit height must be a positive pixel count.")
    try:
        from streamlit import iframe
    except ImportError as error:
        raise ImportError(
            "Install Streamlit 1.56 or later with pip install 'chartslibraryui[streamlit]'."
        ) from error
    iframe(chart.to_html(), height="content" if height is None else height)
