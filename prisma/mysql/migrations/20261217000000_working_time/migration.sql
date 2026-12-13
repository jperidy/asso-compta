ALTER TABLE `User` MODIFY `role` ENUM('ADMIN', 'EDITOR', 'VIEWER', 'ACCOUNTANT', 'STAFF') NOT NULL DEFAULT 'VIEWER';
ALTER TABLE `User` ADD COLUMN `timeAccess` VARCHAR(191) NOT NULL DEFAULT '';

CREATE TABLE `Employee` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `userId` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    UNIQUE INDEX `Employee_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE `WorkContract` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `convention` VARCHAR(191) NOT NULL DEFAULT 'SPORT',
    `startDate` VARCHAR(191) NOT NULL,
    `endDate` VARCHAR(191) NOT NULL DEFAULT '',
    `weeklyMinutes` INTEGER NOT NULL,
    `annualMinutes` INTEGER NOT NULL,
    `modulated` BOOLEAN NOT NULL DEFAULT true,
    `leaveDays` INTEGER NOT NULL DEFAULT 25,
    INDEX `WorkContract_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE `WorkDay` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `plannedMinutes` INTEGER NOT NULL DEFAULT 0,
    `workedMinutes` INTEGER NULL,
    `absence` VARCHAR(191) NOT NULL DEFAULT '',
    UNIQUE INDEX `WorkDay_employeeId_date_key`(`employeeId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE `OvertimeDeclaration` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `employeeId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `minutes` INTEGER NOT NULL,
    `compensation` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(191) NOT NULL DEFAULT '',
    `declaredBy` VARCHAR(191) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `OvertimeDeclaration_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

ALTER TABLE `Employee` ADD CONSTRAINT `Employee_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `WorkContract` ADD CONSTRAINT `WorkContract_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `WorkDay` ADD CONSTRAINT `WorkDay_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `OvertimeDeclaration` ADD CONSTRAINT `OvertimeDeclaration_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE `Organization` SET `disabledModules` = IF(`disabledModules` = '', 'temps', CONCAT(`disabledModules`, ',temps'));
