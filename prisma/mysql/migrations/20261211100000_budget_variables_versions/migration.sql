CREATE TABLE `BudgetVariable` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `valueHundredths` INTEGER NOT NULL,
    `unit` VARCHAR(191) NOT NULL DEFAULT '',
    `explanation` VARCHAR(1000) NOT NULL DEFAULT '',

    UNIQUE INDEX `BudgetVariable_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE `BudgetVersion` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `year` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `validatedOn` VARCHAR(191) NOT NULL,
    `body` VARCHAR(1000) NOT NULL DEFAULT '',
    `snapshot` MEDIUMTEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BudgetVersion_year_idx`(`year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
