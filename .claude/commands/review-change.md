---
description: Run every review required before a change is considered done
---

Review the current diff: $ARGUMENTS

1. Run `npm run verify`, then `npm run test:e2e`. Report failures with their output.
2. Run the `code-review` skill on the diff, then `security-review`.
3. If accounting, sales or exports changed, use the `accounting-reviewer` agent.
4. If any `.svelte` file changed, use the `accessibility-reviewer` agent.
5. List the findings by severity, with `file:line`. Do not fix them without saying so.
