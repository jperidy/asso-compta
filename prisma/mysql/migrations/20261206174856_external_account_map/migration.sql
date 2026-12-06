-- CreateTable
CREATE TABLE `ExternalAccountMap` (
    `system` VARCHAR(191) NOT NULL,
    `sourceCode` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`system`, `sourceCode`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

