---
name: release
description: Use when preparing a version for deployment
---

1. `npm run verify`, `npm run test:e2e`, `docker compose -f docker-compose.o2switch.yml up --build`.
2. In the container: sign in, record an expense, produce a PDF, back up and restore.
3. Check that `package.json` is higher than the latest tag (`git tag --sort=-v:refname | head -1`): it
   is raised with the first change made after a tag, see Definition of done in `CLAUDE.md`.
4. Follow `docs/deployment.md`. Deploying, pushing and tagging need the owner's explicit approval.
