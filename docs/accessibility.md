# Accessibility (RGAA 4.1.2)

Automated: axe (WCAG 2.0 and 2.1, A and AA) runs on the main pages in `tests/e2e`, plus a reflow
check at 320px. This covers only part of RGAA. **No conformity can be claimed without an audit.**

Still to check by hand: screen reader journeys (NVDA, VoiceOver), keyboard-only journeys, 200% text
zoom, focus after an action, and the PDFs: they declare their language and title but are **not
tagged PDFs**.
