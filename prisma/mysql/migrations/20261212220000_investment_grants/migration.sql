CREATE TABLE `InvestmentGrant` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(191) NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `startDate` VARCHAR(191) NOT NULL,
    `years` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
