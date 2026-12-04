---
name: release
description: Use when preparing a version for deployment
---

1. `npm run verify`, `npm run test:e2e`, `docker compose -f docker-compose.o2switch.yml up --build`.
2. In the container: sign in, record an expense, produce a PDF, back up and restore.
3. Bump `version` in `package.json`.
4. Follow `docs/deployment.md`. Deploying, pushing and tagging need the owner's explicit approval.
