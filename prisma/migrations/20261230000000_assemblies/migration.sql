
-- CreateTable
CREATE TABLE "Assembly" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "categoryId" INTEGER,
    "fleetId" INTEGER,
    "parentId" INTEGER,
    CONSTRAINT "Assembly_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "EquipmentCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assembly_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assembly_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Assembly" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Every object which had parts becomes an assembly named after its records, to be renamed by hand;
-- the object and its parts then all belong to it. The assembly takes the number of the object.
INSERT INTO "Assembly" ("id", "name", "categoryId", "fleetId")
SELECT p."id",
  CASE WHEN length(names) > 80 THEN substr(names, 1, 79) || '…' ELSE names END,
  p."categoryId", p."fleetId"
FROM (
  SELECT e.*, e."name" || ' + ' || (SELECT group_concat(c."name", ' + ') FROM "Equipment" c WHERE c."parentId" = e."id") AS names
  FROM "Equipment" e
  WHERE EXISTS (SELECT 1 FROM "Equipment" c WHERE c."parentId" = e."id")
) p;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Equipment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "reference" TEXT NOT NULL,
    "publicCode" TEXT,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT '',
    "categoryId" INTEGER,
    "fleetId" INTEGER,
    "assemblyId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "state" TEXT NOT NULL DEFAULT 'IN_SERVICE',
    "serialNumber" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "acquisitionDate" TEXT NOT NULL DEFAULT '',
    "dueDate" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Equipment_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "EquipmentCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Equipment_fleetId_fkey" FOREIGN KEY ("fleetId") REFERENCES "Fleet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Equipment_assemblyId_fkey" FOREIGN KEY ("assemblyId") REFERENCES "Assembly" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Equipment" ("acquisitionDate", "categoryId", "assemblyId", "createdAt", "dueDate", "fleetId", "id", "kind", "location", "name", "notes", "publicCode", "quantity", "reference", "serialNumber", "state") SELECT "acquisitionDate", "categoryId", COALESCE("parentId", CASE WHEN EXISTS (SELECT 1 FROM "Equipment" c WHERE c."parentId" = "Equipment"."id") THEN "id" END), "createdAt", "dueDate", "fleetId", "id", "kind", "location", "name", "notes", "publicCode", "quantity", "reference", "serialNumber", "state" FROM "Equipment";
DROP TABLE "Equipment";
ALTER TABLE "new_Equipment" RENAME TO "Equipment";
CREATE UNIQUE INDEX "Equipment_reference_key" ON "Equipment"("reference");
CREATE UNIQUE INDEX "Equipment_publicCode_key" ON "Equipment"("publicCode");
CREATE INDEX "Equipment_assemblyId_idx" ON "Equipment"("assemblyId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Assembly_parentId_idx" ON "Assembly"("parentId");

