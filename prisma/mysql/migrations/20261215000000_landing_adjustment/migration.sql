-- CreateTable
CREATE TABLE `LandingAdjustment` (
    `year` INTEGER NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `remainingCents` INTEGER NOT NULL,
    `actualCents` INTEGER NOT NULL,

    PRIMARY KEY (`year`, `key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
