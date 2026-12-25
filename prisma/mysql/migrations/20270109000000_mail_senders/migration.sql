-- AlterTable
ALTER TABLE `MailCampaign` ADD COLUMN `senderId` INTEGER NULL;

-- CreateTable
CREATE TABLE `MailSender` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `replyTo` VARCHAR(191) NOT NULL DEFAULT '',
    `isDefault` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `MailSender_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `MailCampaign` ADD CONSTRAINT `MailCampaign_senderId_fkey` FOREIGN KEY (`senderId`) REFERENCES `MailSender`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- The address of the e-mail settings becomes the first sender
INSERT INTO `MailSender` (`name`, `email`, `replyTo`, `isDefault`) SELECT `name`, `smtpFrom`, `mailReplyTo`, true FROM `Organization` WHERE `smtpFrom` IS NOT NULL AND `smtpFrom` <> '';
