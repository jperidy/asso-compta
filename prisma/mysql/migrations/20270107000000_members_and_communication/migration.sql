-- AlterTable
ALTER TABLE `Organization` ADD COLUMN `licenceEndDay` INTEGER NOT NULL DEFAULT 31,
    ADD COLUMN `licenceEndMonth` INTEGER NOT NULL DEFAULT 12,
    ADD COLUMN `licenceEndNextYear` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `licenceGraceDays` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `licenceStartDay` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `licenceStartMonth` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `mailAccentColor` VARCHAR(191) NOT NULL DEFAULT '#d29e00',
    ADD COLUMN `mailBatchSeconds` INTEGER NOT NULL DEFAULT 50,
    ADD COLUMN `mailBrandColor` VARCHAR(191) NOT NULL DEFAULT '#03797e',
    ADD COLUMN `mailBreakerPercent` INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN `mailDelayMs` INTEGER NOT NULL DEFAULT 2000,
    ADD COLUMN `mailFillerWords` VARCHAR(1000) NOT NULL DEFAULT 'test, xxx, aaa, none, na, inconnu, sansemail, noemail, exemple, example, pasdemail',
    ADD COLUMN `mailFooter` VARCHAR(1000) NOT NULL DEFAULT '',
    ADD COLUMN `mailMaxPerDay` INTEGER NOT NULL DEFAULT 600,
    ADD COLUMN `mailMaxPerHour` INTEGER NOT NULL DEFAULT 150,
    ADD COLUMN `mailReplyTo` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `mailSignature` VARCHAR(1000) NOT NULL DEFAULT '',
    ADD COLUMN `mailSiteUrl` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `mailTestRequired` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `membershipEndDay` INTEGER NOT NULL DEFAULT 31,
    ADD COLUMN `membershipEndMonth` INTEGER NOT NULL DEFAULT 12,
    ADD COLUMN `membershipEndNextYear` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `membershipGraceDays` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `membershipStartDay` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `membershipStartMonth` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `ImportBatch` ADD COLUMN `kind` VARCHAR(191) NOT NULL DEFAULT 'SALES';

-- CreateTable
CREATE TABLE `Household` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Person` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` ENUM('INDIVIDUAL', 'ORGANISATION') NOT NULL DEFAULT 'INDIVIDUAL',
    `organisationType` VARCHAR(191) NOT NULL DEFAULT '',
    `organisationName` VARCHAR(500) NOT NULL DEFAULT '',
    `lastName` VARCHAR(191) NOT NULL DEFAULT '',
    `firstName` VARCHAR(191) NOT NULL DEFAULT '',
    `birthDate` VARCHAR(191) NOT NULL DEFAULT '',
    `email` VARCHAR(191) NOT NULL DEFAULT '',
    `mobile` VARCHAR(191) NOT NULL DEFAULT '',
    `phone` VARCHAR(191) NOT NULL DEFAULT '',
    `address` VARCHAR(500) NOT NULL DEFAULT '',
    `zipCode` VARCHAR(191) NOT NULL DEFAULT '',
    `city` VARCHAR(191) NOT NULL DEFAULT '',
    `country` VARCHAR(191) NOT NULL DEFAULT '',
    `passportNumber` VARCHAR(191) NOT NULL DEFAULT '',
    `note` VARCHAR(2000) NOT NULL DEFAULT '',
    `benefactor` BOOLEAN NOT NULL DEFAULT false,
    `matchKey` VARCHAR(255) NOT NULL,
    `editedFields` VARCHAR(191) NOT NULL DEFAULT '',
    `source` ENUM('OUIRESA', 'STANDARD', 'MANUAL') NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `contactId` INTEGER NULL,
    `payerId` INTEGER NULL,
    `householdId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Person_matchKey_key`(`matchKey`),
    INDEX `Person_lastName_idx`(`lastName`),
    INDEX `Person_householdId_idx`(`householdId`),
    INDEX `Person_contactId_idx`(`contactId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Subscription` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `personId` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `sourceType` VARCHAR(191) NOT NULL DEFAULT '',
    `sourceTitle` VARCHAR(500) NOT NULL DEFAULT '',
    `nature` ENUM('MEMBERSHIP', 'LICENCE', 'OTHER') NOT NULL,
    `category` ENUM('ANNUAL', 'SEASONAL') NULL,
    `purchasedAt` VARCHAR(191) NOT NULL DEFAULT '',
    `number` VARCHAR(191) NOT NULL DEFAULT '',
    `amountCents` INTEGER NOT NULL DEFAULT 0,
    `payer` VARCHAR(191) NOT NULL DEFAULT '',
    `externalRef` VARCHAR(191) NOT NULL DEFAULT '',
    `dedupeKey` VARCHAR(500) NOT NULL,
    `manual` BOOLEAN NOT NULL DEFAULT false,
    `batchId` INTEGER NULL,

    INDEX `Subscription_year_idx`(`year`),
    UNIQUE INDEX `Subscription_personId_dedupeKey_key`(`personId`, `dedupeKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `PersonOrder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `personId` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `reference` VARCHAR(191) NOT NULL,
    `orderedAt` VARCHAR(191) NOT NULL DEFAULT '',
    `productName` VARCHAR(500) NOT NULL DEFAULT '',
    `productType` VARCHAR(191) NOT NULL DEFAULT '',
    `startDate` VARCHAR(191) NOT NULL DEFAULT '',
    `batchId` INTEGER NULL,

    INDEX `PersonOrder_year_idx`(`year`),
    UNIQUE INDEX `PersonOrder_personId_reference_productName_key`(`personId`, `reference`, `productName`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `TitleRule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `position` INTEGER NOT NULL,
    `typePattern` VARCHAR(191) NOT NULL DEFAULT '',
    `titlePattern` VARCHAR(191) NOT NULL DEFAULT '',
    `nature` ENUM('MEMBERSHIP', 'LICENCE', 'OTHER') NOT NULL,
    `category` ENUM('ANNUAL', 'SEASONAL') NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailAddress` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `status` ENUM('ACTIVE', 'UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED') NOT NULL DEFAULT 'ACTIVE',
    `statusReason` VARCHAR(500) NOT NULL DEFAULT '',
    `statusAt` DATETIME(3) NULL,
    `statusBy` VARCHAR(191) NOT NULL DEFAULT '',
    `inheritedFrom` VARCHAR(191) NOT NULL DEFAULT '',
    `quality` ENUM('VALID', 'UNPROVEN', 'SUSPECT', 'INVALID') NOT NULL DEFAULT 'UNPROVEN',
    `qualityReason` VARCHAR(500) NOT NULL DEFAULT '',
    `checkedAt` DATETIME(3) NULL,
    `lastDeliveredAt` DATETIME(3) NULL,
    `heldAt` DATETIME(3) NULL,
    `heldBy` VARCHAR(191) NOT NULL DEFAULT '',
    `heldReason` VARCHAR(500) NOT NULL DEFAULT '',
    `heldNote` VARCHAR(1000) NOT NULL DEFAULT '',
    `confirmedAt` DATETIME(3) NULL,
    `confirmedBy` VARCHAR(191) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MailAddress_email_key`(`email`),
    UNIQUE INDEX `MailAddress_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailGroup` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `MailGroup_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailGroupMember` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `groupId` INTEGER NOT NULL,
    `personId` INTEGER NOT NULL,

    UNIQUE INDEX `MailGroupMember_groupId_personId_key`(`groupId`, `personId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailAudience` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `criteria` VARCHAR(4000) NOT NULL,
    `predefined` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MailAudience_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailCampaign` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `subject` VARCHAR(500) NOT NULL DEFAULT '',
    `preview` VARCHAR(500) NOT NULL DEFAULT '',
    `body` MEDIUMTEXT NOT NULL DEFAULT '',
    `signer` VARCHAR(191) NOT NULL DEFAULT '',
    `authorId` INTEGER NOT NULL,
    `state` ENUM('DRAFT', 'SENDING', 'PAUSED', 'SENT', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `audienceIds` VARCHAR(1000) NOT NULL DEFAULT '',
    `addressesReviewedAt` DATETIME(3) NULL,
    `addressesReviewedBy` VARCHAR(191) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `pausedReason` VARCHAR(191) NOT NULL DEFAULT '',
    `renderedHtml` MEDIUMTEXT NOT NULL DEFAULT '',
    `renderedText` MEDIUMTEXT NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailRecipient` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `campaignId` INTEGER NOT NULL,
    `addressId` INTEGER NOT NULL,
    `people` VARCHAR(2000) NOT NULL DEFAULT '[]',
    `origin` VARCHAR(191) NOT NULL DEFAULT 'AUDIENCE',
    `removed` BOOLEAN NOT NULL DEFAULT false,
    `removedBy` VARCHAR(191) NOT NULL DEFAULT '',
    `removedAt` DATETIME(3) NULL,
    `state` ENUM('PENDING', 'SENDING', 'SENT', 'FAILED', 'SKIPPED') NOT NULL DEFAULT 'PENDING',
    `reason` VARCHAR(500) NOT NULL DEFAULT '',
    `messageId` VARCHAR(191) NOT NULL DEFAULT '',
    `sentAt` DATETIME(3) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `lockedAt` DATETIME(3) NULL,
    `nextTryAt` DATETIME(3) NULL,

    INDEX `MailRecipient_campaignId_state_idx`(`campaignId`, `state`),
    UNIQUE INDEX `MailRecipient_campaignId_addressId_key`(`campaignId`, `addressId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailTestAddress` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL DEFAULT '',

    UNIQUE INDEX `MailTestAddress_userId_email_key`(`userId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `MailTestSend` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `campaignId` INTEGER NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `userId` INTEGER NOT NULL,
    `sentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `contentHash` VARCHAR(191) NOT NULL,
    `ok` BOOLEAN NOT NULL,
    `error` VARCHAR(500) NOT NULL DEFAULT '',

    INDEX `MailTestSend_campaignId_idx`(`campaignId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `Person` ADD CONSTRAINT `Person_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Person` ADD CONSTRAINT `Person_payerId_fkey` FOREIGN KEY (`payerId`) REFERENCES `Person`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Person` ADD CONSTRAINT `Person_householdId_fkey` FOREIGN KEY (`householdId`) REFERENCES `Household`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscription` ADD CONSTRAINT `Subscription_personId_fkey` FOREIGN KEY (`personId`) REFERENCES `Person`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subscription` ADD CONSTRAINT `Subscription_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PersonOrder` ADD CONSTRAINT `PersonOrder_personId_fkey` FOREIGN KEY (`personId`) REFERENCES `Person`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PersonOrder` ADD CONSTRAINT `PersonOrder_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ImportBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailGroupMember` ADD CONSTRAINT `MailGroupMember_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `MailGroup`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailGroupMember` ADD CONSTRAINT `MailGroupMember_personId_fkey` FOREIGN KEY (`personId`) REFERENCES `Person`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailCampaign` ADD CONSTRAINT `MailCampaign_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailRecipient` ADD CONSTRAINT `MailRecipient_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `MailCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailRecipient` ADD CONSTRAINT `MailRecipient_addressId_fkey` FOREIGN KEY (`addressId`) REFERENCES `MailAddress`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailTestAddress` ADD CONSTRAINT `MailTestAddress_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MailTestSend` ADD CONSTRAINT `MailTestSend_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `MailCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

