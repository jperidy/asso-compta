-- CreateTable
CREATE TABLE `PayrollSheet` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `month` VARCHAR(191) NOT NULL,
    `bonusCents` INTEGER NOT NULL DEFAULT 0,
    `bonusLabel` VARCHAR(191) NOT NULL DEFAULT '',
    `advanceCents` INTEGER NOT NULL DEFAULT 0,
    `expensesCents` INTEGER NOT NULL DEFAULT 0,
    `transportCents` INTEGER NOT NULL DEFAULT 0,
    `note` VARCHAR(2000) NOT NULL DEFAULT '',
    `closedOn` VARCHAR(191) NOT NULL DEFAULT '',
    `closedBy` VARCHAR(191) NOT NULL DEFAULT '',
    `closedLines` MEDIUMTEXT NOT NULL DEFAULT '',

    UNIQUE INDEX `PayrollSheet_employeeId_month_key`(`employeeId`, `month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `PayrollSheet` ADD CONSTRAINT `PayrollSheet_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
