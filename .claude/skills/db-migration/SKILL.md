---
name: db-migration
description: Use when changing prisma/schema.prisma
---

1. Edit `prisma/schema.prisma`; give long text fields a MySQL type in `tools/schema-mysql.mjs`
   (strings hold 191 characters otherwise); run `npm run db:generate`.
2. Create one migration per database, **with the same folder name** (backups compare it):
   `npm run db:migrate -- --name <name>` for SQLite, and for MySQL write
   `prisma/mysql/migrations/<same>/migration.sql` from
   `prisma migrate diff --from-migrations … --to-schema prisma/mysql/schema.prisma --script`.
   Read both: every row must be kept, and new tables use `utf8mb4_bin`. Never edit an applied
   migration. A new model also goes into `models` in `src/lib/server/backup/database.ts`.
3. Journal and sales tables hold legal records: no destructive change to them.
4. Restoring an older backup requires a restart so that migrations are applied; check the new
   migration works on a database from the previous version.
