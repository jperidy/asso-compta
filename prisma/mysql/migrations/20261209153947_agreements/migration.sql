
-- AlterTable
ALTER TABLE `Attachment` ADD COLUMN `agreementId` INTEGER NULL;

-- AlterTable
ALTER TABLE `BankTransaction` ADD COLUMN `agreementId` INTEGER NULL;

-- CreateTable
CREATE TABLE `Agreement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reference` VARCHAR(191) NOT NULL DEFAULT '',
    `title` VARCHAR(500) NOT NULL,
    `kind` ENUM('SUBSIDY', 'PARTNERSHIP', 'PREMISES', 'SERVICE', 'SPONSORSHIP', 'OTHER') NOT NULL,
    `incoming` BOOLEAN NOT NULL DEFAULT true,
    `contactId` INTEGER NULL,
    `signedDate` VARCHAR(191) NOT NULL DEFAULT '',
    `startDate` VARCHAR(191) NOT NULL DEFAULT '',
    `endDate` VARCHAR(191) NOT NULL DEFAULT '',
    `reportDueDate` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL DEFAULT 0,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `AgreementInstalment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `agreementId` INTEGER NOT NULL,
    `dueDate` VARCHAR(191) NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `label` VARCHAR(191) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_agreementId_fkey` FOREIGN KEY (`agreementId`) REFERENCES `Agreement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankTransaction` ADD CONSTRAINT `BankTransaction_agreementId_fkey` FOREIGN KEY (`agreementId`) REFERENCES `Agreement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Agreement` ADD CONSTRAINT `Agreement_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgreementInstalment` ADD CONSTRAINT `AgreementInstalment_agreementId_fkey` FOREIGN KEY (`agreementId`) REFERENCES `Agreement`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

