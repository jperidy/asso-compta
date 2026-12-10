-- CreateTable
CREATE TABLE `ArchivedRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` VARCHAR(191) NOT NULL,
    `sourceId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `label` VARCHAR(500) NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `account` VARCHAR(191) NOT NULL DEFAULT '',
    `party` VARCHAR(191) NOT NULL DEFAULT '',
    `category` VARCHAR(191) NOT NULL DEFAULT '',
    `reference` VARCHAR(191) NOT NULL DEFAULT '',
    `note` VARCHAR(1000) NOT NULL DEFAULT '',

    INDEX `ArchivedRecord_date_idx`(`date`),
    UNIQUE INDEX `ArchivedRecord_kind_sourceId_key`(`kind`, `sourceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
