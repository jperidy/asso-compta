CREATE TABLE `ExternalAsset` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reference` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL DEFAULT '',
    `label` VARCHAR(500) NOT NULL,
    `date` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL,
    `assetLineId` INTEGER NULL,

    UNIQUE INDEX `ExternalAsset_reference_key`(`reference`),
    INDEX `ExternalAsset_assetLineId_idx`(`assetLineId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

ALTER TABLE `ExternalAsset` ADD CONSTRAINT `ExternalAsset_assetLineId_fkey` FOREIGN KEY (`assetLineId`) REFERENCES `AssetLine`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
