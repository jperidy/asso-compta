---
name: ui-component
description: Use when creating or changing a Svelte component or a form
---

- Reuse `Field`, `Form`, `Button`, `Card`, `DataTable`, `PageHeader`, `Confirm`, `Badge`, `Money`.
- Native elements before custom widgets. No browser dialogs.
- Exception: the working-time calendar is filled in place (see `CLAUDE.md`).
- Never an edit or add form on the page that displays a record: a button leads to a dedicated page,
  which returns to the record after saving or cancelling.
- Every control has a visible label; repeated buttons get a name that starts with the visible text.
- Keep the form usable without JavaScript.
- Colours from `@theme` in `src/app.css`, contrast AA.
- Style with Tailwind classes only: no hand-written CSS rule. Classes shared by several elements are
  constants in `src/lib/components/ui/styles.ts`.
