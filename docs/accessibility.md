# Accessibility (RGAA 4.1.2)

Automated: axe (WCAG 2.0 and 2.1, A and AA) runs on the main pages in `tests/e2e`, plus a reflow
check at 320px. This covers only part of RGAA. **No conformity can be claimed without an audit.**

Still to check by hand: screen reader journeys (NVDA, VoiceOver), keyboard-only journeys, 200% text
zoom, focus after an action, and the PDFs: they declare their language and title but are **not
tagged PDFs**.

Charts: the tooltips (`ChartTip`) are a pointer help only; every amount is also in a table next to
the chart, and Escape closes a tooltip. The tooltip itself cannot be hovered (WCAG 1.4.13 asks for
this): the table is the accessible equivalent. The `HundredBars` and funding palettes were checked
for colour blindness with the dataviz validator; the two lighter colours rely on the table for
contrast.
