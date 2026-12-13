---
name: responsive
description: Use when creating or changing any page or component of asso-compta, and before finishing a change that touches the interface, to check it on a phone, a narrow window and a desktop
---

A page is not done until it has been **looked at** at four widths: 320, 390 (phone), 600 (narrow
window, the width where layouts break most often) and 1280.

## Rules

1. **Nothing is removed on a small screen.** A chart, a column that carries the message or an action
   must still be there: move it under its label, stack it, or fold it, never `hidden` below `sm`.
   `hidden sm:…` is only for pure decoration.
2. **Header buttons are direct children of `PageHeader`.** A `span` or `div` around them breaks the
   grid. More than three secondary links: ask whether they belong to the header at all.
3. **No horizontal scroll of the page.** A wide table scrolls inside its own region
   (`overflow-x-auto`, `role="region"`, `aria-label`, `tabindex="0"`) and keeps its first column
   visible (`sticky left-0`), or becomes a list of cards.
4. **Equal widths for neighbouring controls.** Use a grid (`grid-cols-[repeat(auto-fill,minmax(…))]`
   or `actions` from `components/ui/styles.ts`), not `flex-wrap` with growing items, which leaves one
   stretched button alone on the last row.
5. Touch targets are at least 44 px high (`min-h-11`); text is at least 14 px.
6. Filters and tabs take the full width on a phone and line up on the same edges as the cards.

## Check

```sh
npm run build
node tools/screenshots.mjs <base-url> <email> <password> /budget /budget/tresorerie …
```

It writes one picture per page and width under `screenshots/` (ignored by git) and fails when a page
is wider than the window. **Open the pictures and read them**: the overflow check does not see an
ugly layout. Look for buttons of unequal width, a lonely item on a row, labels cut or piled up,
charts gone, and space wasted above the first useful figure.

Then add the page to the 320 px loop of `tests/e2e/journeys.spec.ts`.
