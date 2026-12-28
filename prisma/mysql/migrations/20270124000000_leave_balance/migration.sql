-- AlterTable
ALTER TABLE `Employee` ADD COLUMN `leaveBalanceDate` VARCHAR(191) NOT NULL DEFAULT '';
ALTER TABLE `Employee` ADD COLUMN `leaveBalanceHundredths` INTEGER NOT NULL DEFAULT 0;
