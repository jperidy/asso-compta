-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "system" TEXT NOT NULL,
    "fileNames" TEXT NOT NULL,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "documentCount" INTEGER NOT NULL,
    "paymentCount" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "SalesPayment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "documentId" INTEGER,
    "date" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "methodDetail" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL,
    "invoiceRef" TEXT NOT NULL DEFAULT '',
    "externalSystem" TEXT NOT NULL DEFAULT '',
    "externalKey" TEXT,
    "transactionId" INTEGER,
    "linkSource" TEXT NOT NULL DEFAULT '',
    "batchId" INTEGER,
    CONSTRAINT "SalesPayment_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesPayment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesPayment_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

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
    "externalSystem" TEXT NOT NULL DEFAULT '',
    "externalRef" TEXT,
    "externalInvoiceRefs" TEXT NOT NULL DEFAULT '',
    "batchId" INTEGER,
    CONSTRAINT "SalesDocument_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesDocument_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalesDocument_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalesDocument_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SalesDocument" ("activityEnd", "activityStart", "categoryId", "contactId", "costing", "createdAt", "discountBasisPoints", "dueDate", "id", "issueDate", "issuedSnapshot", "kind", "location", "minParticipants", "notes", "number", "participants", "paymentDate", "paymentMethod", "sourceId", "status", "subject", "totalCents") SELECT "activityEnd", "activityStart", "categoryId", "contactId", "costing", "createdAt", "discountBasisPoints", "dueDate", "id", "issueDate", "issuedSnapshot", "kind", "location", "minParticipants", "notes", "number", "participants", "paymentDate", "paymentMethod", "sourceId", "status", "subject", "totalCents" FROM "SalesDocument";
DROP TABLE "SalesDocument";
ALTER TABLE "new_SalesDocument" RENAME TO "SalesDocument";
CREATE UNIQUE INDEX "SalesDocument_number_key" ON "SalesDocument"("number");
CREATE UNIQUE INDEX "SalesDocument_externalSystem_externalRef_key" ON "SalesDocument"("externalSystem", "externalRef");
CREATE TABLE "new_SalesLine" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "documentId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "designation" TEXT NOT NULL,
    "quantityHundredths" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "serviceStart" TEXT NOT NULL DEFAULT '',
    "serviceEnd" TEXT NOT NULL DEFAULT '',
    "accountCode" TEXT NOT NULL DEFAULT '',
    "productType" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "SalesLine_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "SalesDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SalesLine" ("designation", "documentId", "id", "position", "quantityHundredths", "unit", "unitPriceCents") SELECT "designation", "documentId", "id", "position", "quantityHundredths", "unit", "unitPriceCents" FROM "SalesLine";
DROP TABLE "SalesLine";
ALTER TABLE "new_SalesLine" RENAME TO "SalesLine";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "SalesPayment_date_idx" ON "SalesPayment"("date");

-- CreateIndex
CREATE INDEX "SalesPayment_transactionId_idx" ON "SalesPayment"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "SalesPayment_externalSystem_externalKey_key" ON "SalesPayment"("externalSystem", "externalKey");
