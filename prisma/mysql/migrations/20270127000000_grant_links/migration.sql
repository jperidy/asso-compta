-- AlterTable
ALTER TABLE `InvestmentGrant` ADD COLUMN `agreementId` INTEGER NULL,
    ADD COLUMN `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    ADD COLUMN `releasedBeforeCents` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `releasedUntil` VARCHAR(191) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `GrantReceipt` (
    `entryId` INTEGER NOT NULL,
    `grantId` INTEGER NOT NULL,

    INDEX `GrantReceipt_grantId_idx`(`grantId`),
    PRIMARY KEY (`entryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `GrantAsset` (
    `grantId` INTEGER NOT NULL,
    `assetLineId` INTEGER NOT NULL,
    `amountCents` INTEGER NOT NULL,

    INDEX `GrantAsset_assetLineId_idx`(`assetLineId`),
    PRIMARY KEY (`grantId`, `assetLineId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `GrantRelease` (
    `grantId` INTEGER NOT NULL,
    `fiscalYearId` INTEGER NOT NULL,
    `amountCents` INTEGER NOT NULL,

    INDEX `GrantRelease_fiscalYearId_idx`(`fiscalYearId`),
    PRIMARY KEY (`grantId`, `fiscalYearId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `InvestmentGrant` ADD CONSTRAINT `InvestmentGrant_agreementId_fkey` FOREIGN KEY (`agreementId`) REFERENCES `Agreement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantReceipt` ADD CONSTRAINT `GrantReceipt_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `JournalEntry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantReceipt` ADD CONSTRAINT `GrantReceipt_grantId_fkey` FOREIGN KEY (`grantId`) REFERENCES `InvestmentGrant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantAsset` ADD CONSTRAINT `GrantAsset_grantId_fkey` FOREIGN KEY (`grantId`) REFERENCES `InvestmentGrant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantAsset` ADD CONSTRAINT `GrantAsset_assetLineId_fkey` FOREIGN KEY (`assetLineId`) REFERENCES `AssetLine`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantRelease` ADD CONSTRAINT `GrantRelease_grantId_fkey` FOREIGN KEY (`grantId`) REFERENCES `InvestmentGrant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GrantRelease` ADD CONSTRAINT `GrantRelease_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
