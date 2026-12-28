-- AlterTable
ALTER TABLE `Attachment` ADD COLUMN `actionId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `Attachment_actionId_idx` ON `Attachment`(`actionId`);

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
