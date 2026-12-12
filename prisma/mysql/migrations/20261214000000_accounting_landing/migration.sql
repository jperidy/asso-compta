-- CreateTable
CREATE TABLE `PastAmount` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `year` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `dated` BOOLEAN NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL,

    INDEX `PastAmount_year_idx`(`year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `ActivityAccount` (
    `accountCode` VARCHAR(191) NOT NULL,
    `activity` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`accountCode`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `ActivityBudget` (
    `year` INTEGER NOT NULL,
    `activity` VARCHAR(191) NOT NULL,
    `amountCents` INTEGER NOT NULL,

    PRIMARY KEY (`year`, `activity`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

