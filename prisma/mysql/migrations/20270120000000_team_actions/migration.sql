-- AlterTable
ALTER TABLE `EquipmentEvent` ADD COLUMN `actionId` INTEGER NULL;

-- AlterTable
ALTER TABLE `PushConfig` ADD COLUMN `lastSummaryWeek` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `schoolHolidaysDay` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `schoolHolidaysError` VARCHAR(500) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `TeamMember` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL DEFAULT '',
    `userId` INTEGER NULL,
    `employeeId` INTEGER NULL,
    `personId` INTEGER NULL,
    `hidden` BOOLEAN NOT NULL DEFAULT false,
    `summary` BOOLEAN NOT NULL DEFAULT true,
    `summaryWeek` VARCHAR(191) NOT NULL DEFAULT '',

    UNIQUE INDEX `TeamMember_userId_key`(`userId`),
    UNIQUE INDEX `TeamMember_employeeId_key`(`employeeId`),
    UNIQUE INDEX `TeamMember_personId_key`(`personId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TeamEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(500) NOT NULL,
    `startDate` VARCHAR(191) NOT NULL,
    `endDate` VARCHAR(191) NOT NULL DEFAULT '',
    `responsibleId` INTEGER NOT NULL,
    `closedOn` VARCHAR(191) NOT NULL DEFAULT '',
    `keepNote` VARCHAR(2000) NOT NULL DEFAULT '',
    `changeNote` VARCHAR(2000) NOT NULL DEFAULT '',
    `cancelReason` VARCHAR(500) NOT NULL DEFAULT '',

    INDEX `TeamEvent_startDate_idx`(`startDate`),
    INDEX `TeamEvent_responsibleId_idx`(`responsibleId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TeamAction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(500) NOT NULL,
    `description` VARCHAR(2000) NOT NULL DEFAULT '',
    `nature` ENUM('MAINTENANCE', 'ORGANISATION', 'COMMUNICATION') NOT NULL DEFAULT 'ORGANISATION',
    `status` ENUM('TODO', 'DOING', 'WAIT', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'TODO',
    `responsibleId` INTEGER NULL,
    `proposedId` INTEGER NULL,
    `dueDate` VARCHAR(191) NOT NULL DEFAULT '',
    `firstDueDate` VARCHAR(191) NOT NULL DEFAULT '',
    `dueMoves` INTEGER NOT NULL DEFAULT 0,
    `dueFollows` BOOLEAN NOT NULL DEFAULT false,
    `assignedOn` VARCHAR(191) NOT NULL DEFAULT '',
    `movedOn` VARCHAR(191) NOT NULL DEFAULT '',
    `formerId` INTEGER NULL,
    `formerOn` VARCHAR(191) NOT NULL DEFAULT '',
    `estimatedMinutes` INTEGER NOT NULL,
    `spentMinutes` INTEGER NULL,
    `waitReason` VARCHAR(500) NOT NULL DEFAULT '',
    `remindDate` VARCHAR(191) NOT NULL DEFAULT '',
    `doneDate` VARCHAR(191) NOT NULL DEFAULT '',
    `cancelReason` VARCHAR(500) NOT NULL DEFAULT '',
    `repeatMonths` INTEGER NOT NULL DEFAULT 0,
    `repeatDay` INTEGER NOT NULL DEFAULT 0,
    `repeated` BOOLEAN NOT NULL DEFAULT false,
    `eventId` INTEGER NULL,
    `required` BOOLEAN NOT NULL DEFAULT false,
    `waived` BOOLEAN NOT NULL DEFAULT false,
    `afterEvent` BOOLEAN NOT NULL DEFAULT false,
    `parentId` INTEGER NULL,
    `afterId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TeamAction_status_dueDate_idx`(`status`, `dueDate`),
    INDEX `TeamAction_responsibleId_idx`(`responsibleId`),
    INDEX `TeamAction_proposedId_idx`(`proposedId`),
    INDEX `TeamAction_eventId_idx`(`eventId`),
    INDEX `TeamAction_parentId_idx`(`parentId`),
    INDEX `TeamAction_afterId_idx`(`afterId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TeamActionWatcher` (
    `actionId` INTEGER NOT NULL,
    `memberId` INTEGER NOT NULL,

    INDEX `TeamActionWatcher_memberId_idx`(`memberId`),
    PRIMARY KEY (`actionId`, `memberId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TeamActionSlot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `actionId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `minutes` INTEGER NOT NULL,

    INDEX `TeamActionSlot_date_idx`(`date`),
    UNIQUE INDEX `TeamActionSlot_actionId_date_key`(`actionId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TeamActionNote` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `actionId` INTEGER NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `authorName` VARCHAR(191) NOT NULL DEFAULT '',
    `text` VARCHAR(2000) NOT NULL,

    INDEX `TeamActionNote_actionId_idx`(`actionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `ReservedTime` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `memberId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `minutes` INTEGER NOT NULL,
    `label` VARCHAR(500) NOT NULL,

    INDEX `ReservedTime_memberId_date_idx`(`memberId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `SchoolHoliday` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `zone` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `startDate` VARCHAR(191) NOT NULL,
    `endDate` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `SchoolHoliday_zone_startDate_key`(`zone`, `startDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateIndex
CREATE INDEX `EquipmentEvent_actionId_idx` ON `EquipmentEvent`(`actionId`);

-- AddForeignKey
ALTER TABLE `EquipmentEvent` ADD CONSTRAINT `EquipmentEvent_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamMember` ADD CONSTRAINT `TeamMember_personId_fkey` FOREIGN KEY (`personId`) REFERENCES `Person`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamEvent` ADD CONSTRAINT `TeamEvent_responsibleId_fkey` FOREIGN KEY (`responsibleId`) REFERENCES `TeamMember`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamAction` ADD CONSTRAINT `TeamAction_responsibleId_fkey` FOREIGN KEY (`responsibleId`) REFERENCES `TeamMember`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamAction` ADD CONSTRAINT `TeamAction_proposedId_fkey` FOREIGN KEY (`proposedId`) REFERENCES `TeamMember`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamAction` ADD CONSTRAINT `TeamAction_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `TeamEvent`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamAction` ADD CONSTRAINT `TeamAction_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `TeamAction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamAction` ADD CONSTRAINT `TeamAction_afterId_fkey` FOREIGN KEY (`afterId`) REFERENCES `TeamAction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamActionWatcher` ADD CONSTRAINT `TeamActionWatcher_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamActionWatcher` ADD CONSTRAINT `TeamActionWatcher_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `TeamMember`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamActionSlot` ADD CONSTRAINT `TeamActionSlot_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeamActionNote` ADD CONSTRAINT `TeamActionNote_actionId_fkey` FOREIGN KEY (`actionId`) REFERENCES `TeamAction`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ReservedTime` ADD CONSTRAINT `ReservedTime_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `TeamMember`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Whoever had an access to the team application gets the same one on its actions
UPDATE `User` SET `access` = CONCAT(`access`, ',actions:write') WHERE CONCAT(',', `access`, ',') LIKE '%,equipe:write,%';
UPDATE `User` SET `access` = CONCAT(`access`, ',actions:limited') WHERE CONCAT(',', `access`, ',') LIKE '%,equipe:limited,%';
UPDATE `User` SET `access` = CONCAT(`access`, ',actions:read') WHERE CONCAT(',', `access`, ',') LIKE '%,equipe:read,%';

-- An optional part: an installation already in use turns it on in the settings
UPDATE `Organization` SET `disabledModules` = CASE `disabledModules` WHEN '' THEN 'actions' ELSE CONCAT(`disabledModules`, ',actions') END;
