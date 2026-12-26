-- AlterTable
ALTER TABLE `BankMatch` ADD COLUMN `groupedWithId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `BankMatch_groupedWithId_idx` ON `BankMatch`(`groupedWithId`);

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_groupedWithId_fkey` FOREIGN KEY (`groupedWithId`) REFERENCES `BankTransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
