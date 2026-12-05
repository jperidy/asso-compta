---
name: ui-component
description: Use when creating or changing a Svelte component or a form
---

- Reuse `Field`, `Form`, `Button`, `Card`, `DataTable`, `PageHeader`, `Confirm`, `Badge`, `Money`.
- Native elements before custom widgets. No browser dialogs.
- Every control has a visible label; repeated buttons get a name that starts with the visible text.
- Keep the form usable without JavaScript.
- Colours from `@theme` in `src/app.css`, contrast AA.
- Style with Tailwind classes only: no hand-written CSS rule. Classes shared by several elements are
  constants in `src/lib/components/ui/styles.ts`.
