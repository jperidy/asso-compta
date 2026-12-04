---
name: db-migration
description: Use when changing prisma/schema.prisma
---

1. Edit the schema, then `npm run db:migrate -- --name <name>`.
2. Read the generated SQL: SQLite table rebuilds must keep every row. Never edit an applied
   migration.
3. Journal and sales tables hold legal records: no destructive change to them.
4. Restoring an older backup requires a restart so that migrations are applied; check the new
   migration works on a database from the previous version.
