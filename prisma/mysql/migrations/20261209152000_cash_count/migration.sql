
-- CreateTable
CREATE TABLE `CashCount` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `date` VARCHAR(191) NOT NULL,
    `expectedCents` INTEGER NOT NULL,
    `countedCents` INTEGER NOT NULL,
    `note` VARCHAR(2000) NOT NULL DEFAULT '',
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

