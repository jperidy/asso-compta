-- CreateTable
CREATE TABLE "ArchivedRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "sourceId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "account" TEXT NOT NULL DEFAULT '',
    "party" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "reference" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT ''
);

-- CreateIndex
CREATE INDEX "ArchivedRecord_date_idx" ON "ArchivedRecord"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ArchivedRecord_kind_sourceId_key" ON "ArchivedRecord"("kind", "sourceId");
