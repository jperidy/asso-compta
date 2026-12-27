-- AlterTable
ALTER TABLE `MailCampaign` ADD COLUMN `groupIds` VARCHAR(1000) NOT NULL DEFAULT '';

-- DropForeignKey
ALTER TABLE `MailGroupMember` DROP FOREIGN KEY `MailGroupMember_personId_fkey`;

-- AlterTable
ALTER TABLE `MailGroupMember` ADD COLUMN `contactId` INTEGER NULL,
    ADD COLUMN `email` VARCHAR(191) NULL,
    ADD COLUMN `name` VARCHAR(191) NOT NULL DEFAULT '',
    MODIFY `personId` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `MailGroupMember_groupId_contactId_key` ON `MailGroupMember`(`groupId`, `contactId`);

-- CreateIndex
CREATE UNIQUE INDEX `MailGroupMember_groupId_email_key` ON `MailGroupMember`(`groupId`, `email`);

-- AddForeignKey
ALTER TABLE `MailGroupMember` ADD CONSTRAINT `MailGroupMember_personId_fkey` FOREIGN KEY (`personId`) REFERENCES `Person`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailGroupMember` ADD CONSTRAINT `MailGroupMember_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
