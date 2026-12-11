CREATE TABLE `DonationReceipt` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `operationId` INTEGER NOT NULL,
    `number` VARCHAR(191) NOT NULL,
    `issuedOn` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `DonationReceipt_operationId_key`(`operationId`),
    UNIQUE INDEX `DonationReceipt_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

ALTER TABLE `Attachment` ADD COLUMN `receiptId` INTEGER NULL;
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `DonationReceipt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
