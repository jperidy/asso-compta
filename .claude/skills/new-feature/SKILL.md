---
name: new-feature
description: Use when adding a feature or page to asso-compta, from domain rule to browser test
---

1. Write the user journey in French in `docs/journeys.md`: shortest path, plain words. Display pages
   hold no form: list the pages (view, create, edit, add) before writing them.
2. Pure rule in `src/lib/domain/` with a unit test first.
3. Write operation in `src/lib/server/services/`, in a transaction, throwing `BusinessError`
   with a French message; integration test in `tests/integration/`.
4. Route: `load` plus actions wrapped in `action()`, inputs validated with `parse()`.
5. Access: check `src/lib/server/access.ts`; admin-only actions outside `/reglages` check the role.
6. UI from `src/lib/components/ui/`.
7. Extend `tests/e2e/journeys.spec.ts` with the journey and an axe check.
8. Update the manual and the documents with the `docs-update` skill.
9. Finish with `/review-change`.
