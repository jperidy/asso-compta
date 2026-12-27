-- AlterTable
ALTER TABLE `MailSender` ADD COLUMN `restricted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `smtpPassword` VARCHAR(1000) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `MailSenderUser` (
    `senderId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,

    INDEX `MailSenderUser_userId_idx`(`userId`),
    PRIMARY KEY (`senderId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `MailSenderUser` ADD CONSTRAINT `MailSenderUser_senderId_fkey` FOREIGN KEY (`senderId`) REFERENCES `MailSender`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailSenderUser` ADD CONSTRAINT `MailSenderUser_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
