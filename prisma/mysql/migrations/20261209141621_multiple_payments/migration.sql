
-- DropForeignKey
ALTER TABLE `BankMatch` DROP FOREIGN KEY `BankMatch_purchaseId_fkey`;

-- DropForeignKey
ALTER TABLE `BankMatch` DROP FOREIGN KEY `BankMatch_salesDocumentId_fkey`;

-- DropIndex
DROP INDEX `BankMatch_purchaseId_key` ON `BankMatch`;

-- DropIndex
DROP INDEX `BankMatch_salesDocumentId_key` ON `BankMatch`;

-- AlterTable
ALTER TABLE `BankMatch` ADD COLUMN `amountCents` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `InvoicePayment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchaseId` INTEGER NULL,
    `salesDocumentId` INTEGER NULL,
    `date` VARCHAR(191) NOT NULL,
    `method` ENUM('TRANSFER', 'CARD', 'DIRECT_DEBIT', 'CHEQUE', 'CASH') NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `reference` VARCHAR(191) NOT NULL DEFAULT '',
    `entryId` INTEGER NULL,
    `matchId` INTEGER NULL,

    UNIQUE INDEX `InvoicePayment_matchId_key`(`matchId`),
    INDEX `InvoicePayment_purchaseId_idx`(`purchaseId`),
    INDEX `InvoicePayment_salesDocumentId_idx`(`salesDocumentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateIndex
CREATE INDEX `BankMatch_purchaseId_idx` ON `BankMatch`(`purchaseId`);

-- CreateIndex
CREATE INDEX `BankMatch_salesDocumentId_idx` ON `BankMatch`(`salesDocumentId`);

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_salesDocumentId_fkey` FOREIGN KEY (`salesDocumentId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoicePayment` ADD CONSTRAINT `InvoicePayment_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoicePayment` ADD CONSTRAINT `InvoicePayment_salesDocumentId_fkey` FOREIGN KEY (`salesDocumentId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoicePayment` ADD CONSTRAINT `InvoicePayment_matchId_fkey` FOREIGN KEY (`matchId`) REFERENCES `BankMatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Each document paid so far becomes one payment for its whole amount, with its journal entry
INSERT INTO InvoicePayment (purchaseId, date, method, amountCents, reference, entryId)
SELECT p.id, p.paymentDate, p.paymentMethod, p.amountCents, p.paymentReference,
  (SELECT MAX(e.id) FROM JournalEntry e
    WHERE e.sourceType = 'PURCHASE' AND e.sourceId = p.id AND e.journal IN ('BQ', 'CA')
      AND e.reversesId IS NULL
      AND NOT EXISTS (SELECT 1 FROM JournalEntry r WHERE r.reversesId = e.id))
FROM Purchase p
WHERE p.paymentDate IS NOT NULL AND p.paymentMethod IS NOT NULL;

INSERT INTO InvoicePayment (salesDocumentId, date, method, amountCents, reference, entryId)
SELECT s.id, s.paymentDate, s.paymentMethod, s.totalCents, '',
  (SELECT MAX(e.id) FROM JournalEntry e
    WHERE e.sourceType = 'SALE' AND e.sourceId = s.id AND e.journal IN ('BQ', 'CA')
      AND e.reversesId IS NULL
      AND NOT EXISTS (SELECT 1 FROM JournalEntry r WHERE r.reversesId = e.id))
FROM SalesDocument s
WHERE s.kind = 'INVOICE' AND s.externalSystem = '' AND s.paymentDate IS NOT NULL
  AND s.paymentMethod IS NOT NULL;

-- A bank link covers the whole document it was made for
UPDATE BankMatch SET amountCents = (SELECT p.amountCents FROM Purchase p WHERE p.id = BankMatch.purchaseId)
WHERE purchaseId IS NOT NULL;
UPDATE BankMatch SET amountCents = (SELECT s.totalCents FROM SalesDocument s WHERE s.id = BankMatch.salesDocumentId)
WHERE salesDocumentId IS NOT NULL;

UPDATE InvoicePayment SET matchId = (
  SELECT m.id FROM BankMatch m WHERE m.purchaseId = InvoicePayment.purchaseId AND m.paidByMatch = 1)
WHERE purchaseId IS NOT NULL;
UPDATE InvoicePayment SET matchId = (
  SELECT m.id FROM BankMatch m WHERE m.salesDocumentId = InvoicePayment.salesDocumentId AND m.paidByMatch = 1)
WHERE salesDocumentId IS NOT NULL;
