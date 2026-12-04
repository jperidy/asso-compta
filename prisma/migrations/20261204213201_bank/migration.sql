-- CreateTable
CREATE TABLE "BankAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bankId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,
    "balanceCents" INTEGER NOT NULL,
    "balanceDate" TEXT NOT NULL,
    "knownSince" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "BankTransaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "accountId" INTEGER NOT NULL,
    "fitid" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "posted" BOOLEAN NOT NULL DEFAULT false,
    "ignored" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BankTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "BankAccount" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BankMatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "transactionId" INTEGER NOT NULL,
    "purchaseId" INTEGER,
    "salesDocumentId" INTEGER,
    "operationId" INTEGER,
    "paidByMatch" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BankMatch_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BankMatch_salesDocumentId_fkey" FOREIGN KEY ("salesDocumentId") REFERENCES "SalesDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BankRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pattern" TEXT NOT NULL,
    "categoryId" INTEGER,
    "accountCode" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "BankRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BankAccount_bankId_branchId_number_key" ON "BankAccount"("bankId", "branchId", "number");

-- CreateIndex
CREATE INDEX "BankTransaction_date_idx" ON "BankTransaction"("date");

-- CreateIndex
CREATE UNIQUE INDEX "BankTransaction_accountId_fitid_key" ON "BankTransaction"("accountId", "fitid");

-- CreateIndex
CREATE UNIQUE INDEX "BankMatch_purchaseId_key" ON "BankMatch"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "BankMatch_salesDocumentId_key" ON "BankMatch"("salesDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "BankMatch_operationId_key" ON "BankMatch"("operationId");

-- CreateIndex
CREATE UNIQUE INDEX "BankRule_pattern_key" ON "BankRule"("pattern");
