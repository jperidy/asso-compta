-- CreateTable
CREATE TABLE `TeamActionDependency` (
    `actionId` INTEGER NOT NULL,
    `beforeId` INTEGER NOT NULL,

    INDEX `TeamActionDependency_beforeId_idx`(`beforeId`),
    PRIMARY KEY (`actionId`, `beforeId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `TeamActionDependency` ADD CONSTRAINT `TeamActionDependency_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamActionDependency` ADD CONSTRAINT `TeamActionDependency_beforeId_fkey` FOREIGN KEY (`beforeId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- The single action waited for becomes the first of several
INSERT INTO `TeamActionDependency` (`actionId`, `beforeId`) SELECT `id`, `afterId` FROM `TeamAction` WHERE `afterId` IS NOT NULL;

-- DropForeignKey
ALTER TABLE `TeamAction` DROP FOREIGN KEY `TeamAction_afterId_fkey`;

-- DropIndex
DROP INDEX `TeamAction_afterId_idx` ON `TeamAction`;

-- AlterTable
ALTER TABLE `TeamAction` DROP COLUMN `afterId`,
    ADD COLUMN `repeatRank` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `repeatUntil` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `repeatWeekdays` VARCHAR(191) NOT NULL DEFAULT '';
