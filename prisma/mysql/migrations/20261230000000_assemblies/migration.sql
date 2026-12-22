-- CreateTable
CREATE TABLE `Assembly` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(500) NOT NULL,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    `categoryId` INTEGER NULL,
    `fleetId` INTEGER NULL,
    `parentId` INTEGER NULL,

    INDEX `Assembly_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `Assembly` ADD CONSTRAINT `Assembly_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `EquipmentCategory`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Assembly` ADD CONSTRAINT `Assembly_fleetId_fkey` FOREIGN KEY (`fleetId`) REFERENCES `Fleet`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Assembly` ADD CONSTRAINT `Assembly_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Assembly`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `Equipment` ADD COLUMN `assemblyId` INTEGER NULL;

-- Every object which had parts becomes an assembly named after its records, to be renamed by hand;
-- the object and its parts then all belong to it. The assembly takes the number of the object.
INSERT INTO `Assembly` (`id`, `name`, `categoryId`, `fleetId`)
SELECT p.`id`,
  CASE WHEN CHAR_LENGTH(p.`names`) > 80 THEN CONCAT(LEFT(p.`names`, 79), '…') ELSE p.`names` END,
  p.`categoryId`, p.`fleetId`
FROM (
  SELECT e.`id`, e.`categoryId`, e.`fleetId`,
    CONCAT(e.`name`, ' + ', (SELECT GROUP_CONCAT(c.`name` SEPARATOR ' + ') FROM `Equipment` c WHERE c.`parentId` = e.`id`)) AS `names`
  FROM `Equipment` e
  WHERE EXISTS (SELECT 1 FROM `Equipment` c WHERE c.`parentId` = e.`id`)
) p;

UPDATE `Equipment` SET `assemblyId` = `parentId` WHERE `parentId` IS NOT NULL;
UPDATE `Equipment` SET `assemblyId` = `id` WHERE `id` IN (SELECT `id` FROM `Assembly`);

-- DropForeignKey
ALTER TABLE `Equipment` DROP FOREIGN KEY `Equipment_parentId_fkey`;

-- DropIndex
DROP INDEX `Equipment_parentId_idx` ON `Equipment`;

-- AlterTable
ALTER TABLE `Equipment` DROP COLUMN `parentId`;

-- CreateIndex
CREATE INDEX `Equipment_assemblyId_idx` ON `Equipment`(`assemblyId`);

-- AddForeignKey
ALTER TABLE `Equipment` ADD CONSTRAINT `Equipment_assemblyId_fkey` FOREIGN KEY (`assemblyId`) REFERENCES `Assembly`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
