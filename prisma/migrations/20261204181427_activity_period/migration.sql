/*
  Warnings:

  - You are about to drop the column `activityDates` on the `SalesDocument` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SalesDocument" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "number" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "contactId" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "issueDate" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "activityStart" TEXT NOT NULL DEFAULT '',
    "activityEnd" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "participants" INTEGER,
    "minParticipants" INTEGER,
    "discountBasisPoints" INTEGER NOT NULL DEFAULT 0,
    "totalCents" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "costing" TEXT,
    "issuedSnapshot" TEXT,
    "sourceId" INTEGER,
    "paymentDate" TEXT,
    "paymentMethod" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalesDocument_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesDocument_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesDocument_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SalesDocument" ("categoryId", "contactId", "costing", "createdAt", "discountBasisPoints", "dueDate", "id", "issueDate", "issuedSnapshot", "kind", "location", "minParticipants", "notes", "number", "participants", "paymentDate", "paymentMethod", "sourceId", "status", "subject", "totalCents") SELECT "categoryId", "contactId", "costing", "createdAt", "discountBasisPoints", "dueDate", "id", "issueDate", "issuedSnapshot", "kind", "location", "minParticipants", "notes", "number", "participants", "paymentDate", "paymentMethod", "sourceId", "status", "subject", "totalCents" FROM "SalesDocument";
DROP TABLE "SalesDocument";
ALTER TABLE "new_SalesDocument" RENAME TO "SalesDocument";
CREATE UNIQUE INDEX "SalesDocument_number_key" ON "SalesDocument"("number");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
