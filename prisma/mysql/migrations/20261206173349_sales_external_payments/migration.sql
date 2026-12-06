-- AlterTable
ALTER TABLE `SalesDocument` ADD COLUMN `batchId` INTEGER NULL,
    ADD COLUMN `externalInvoiceRefs` VARCHAR(1000) NOT NULL DEFAULT '',
    ADD COLUMN `externalRef` VARCHAR(191) NULL,
    ADD COLUMN `externalSystem` VARCHAR(191) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `SalesLine` ADD COLUMN `accountCode` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `productType` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `serviceEnd` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `serviceStart` VARCHAR(191) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `ImportBatch` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `system` VARCHAR(191) NOT NULL,
    `fileNames` VARCHAR(1000) NOT NULL,
    `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `documentCount` INTEGER NOT NULL,
    `paymentCount` INTEGER NOT NULL,
    `totalCents` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `SalesPayment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `documentId` INTEGER NULL,
    `date` VARCHAR(191) NOT NULL,
    `method` ENUM('TRANSFER', 'CARD', 'DIRECT_DEBIT', 'CHEQUE', 'CASH', 'HOLIDAY_VOUCHER', 'OTHER') NOT NULL,
    `methodDetail` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL,
    `invoiceRef` VARCHAR(191) NOT NULL DEFAULT '',
    `externalSystem` VARCHAR(191) NOT NULL DEFAULT '',
    `externalKey` VARCHAR(191) NULL,
    `transactionId` INTEGER NULL,
    `linkSource` VARCHAR(191) NOT NULL DEFAULT '',
    `batchId` INTEGER NULL,

    INDEX `SalesPayment_date_idx`(`date`),
    INDEX `SalesPayment_transactionId_idx`(`transactionId`),
    UNIQUE INDEX `SalesPayment_externalSystem_externalKey_key`(`externalSystem`, `externalKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateIndex
CREATE UNIQUE INDEX `SalesDocument_externalSystem_externalRef_key` ON `SalesDocument`(`externalSystem`, `externalRef`);

-- AddForeignKey
ALTER TABLE `SalesDocument` ADD CONSTRAINT `SalesDocument_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesPayment` ADD CONSTRAINT `SalesPayment_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesPayment` ADD CONSTRAINT `SalesPayment_transactionId_fkey` FOREIGN KEY (`transactionId`) REFERENCES `BankTransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesPayment` ADD CONSTRAINT `SalesPayment_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

