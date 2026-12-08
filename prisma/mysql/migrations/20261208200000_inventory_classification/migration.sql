-- CreateTable
CREATE TABLE `EquipmentCategory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `EquipmentCategory_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Fleet` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `categoryId` INTEGER NOT NULL,

    UNIQUE INDEX `Fleet_categoryId_name_key`(`categoryId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AlterTable
ALTER TABLE `Equipment` ADD COLUMN `categoryId` INTEGER NULL,
    ADD COLUMN `fleetId` INTEGER NULL,
    ADD COLUMN `parentId` INTEGER NULL;

-- Each family typed so far becomes a category
INSERT INTO `EquipmentCategory` (`name`) SELECT DISTINCT `family` COLLATE utf8mb4_bin FROM `Equipment` WHERE `family` <> '';
UPDATE `Equipment` SET `categoryId` = (SELECT `id` FROM `EquipmentCategory` WHERE `name` = `Equipment`.`family` COLLATE utf8mb4_bin);
ALTER TABLE `Equipment` DROP COLUMN `family`;

-- CreateIndex
CREATE INDEX `Equipment_parentId_idx` ON `Equipment`(`parentId`);

-- AddForeignKey
ALTER TABLE `Fleet` ADD CONSTRAINT `Fleet_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `EquipmentCategory`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Equipment` ADD CONSTRAINT `Equipment_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `EquipmentCategory`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Equipment` ADD CONSTRAINT `Equipment_fleetId_fkey` FOREIGN KEY (`fleetId`) REFERENCES `Fleet`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Equipment` ADD CONSTRAINT `Equipment_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Equipment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
