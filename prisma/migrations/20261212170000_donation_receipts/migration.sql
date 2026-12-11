CREATE TABLE "DonationReceipt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "operationId" INTEGER NOT NULL,
    "number" TEXT NOT NULL,
    "issuedOn" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "DonationReceipt_operationId_key" ON "DonationReceipt"("operationId");
CREATE UNIQUE INDEX "DonationReceipt_number_key" ON "DonationReceipt"("number");
ALTER TABLE "Attachment" ADD COLUMN "receiptId" INTEGER REFERENCES "DonationReceipt" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
