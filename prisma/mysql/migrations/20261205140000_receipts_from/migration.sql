-- CreateTable
CREATE TABLE `Organization` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `name` VARCHAR(191) NOT NULL,
    `address` VARCHAR(500) NOT NULL DEFAULT '',
    `zipCode` VARCHAR(191) NOT NULL DEFAULT '',
    `city` VARCHAR(191) NOT NULL DEFAULT '',
    `phone` VARCHAR(191) NOT NULL DEFAULT '',
    `email` VARCHAR(191) NOT NULL DEFAULT '',
    `siret` VARCHAR(191) NOT NULL DEFAULT '',
    `apeCode` VARCHAR(191) NOT NULL DEFAULT '',
    `extraRegistration` VARCHAR(500) NOT NULL DEFAULT '',
    `vatMention` VARCHAR(500) NOT NULL DEFAULT 'Association non soumise à la TVA.',
    `paymentTerms` VARCHAR(1000) NOT NULL DEFAULT 'Paiement à réception de la facture.',
    `latePaymentTerms` VARCHAR(1000) NOT NULL DEFAULT '',
    `bankDetails` VARCHAR(1000) NOT NULL DEFAULT '',
    `quoteConditions` VARCHAR(2000) NOT NULL DEFAULT 'Pour valider ce devis, merci de nous le retourner daté et signé, avec la mention « Bon pour accord ».',
    `quoteValidityDays` INTEGER NOT NULL DEFAULT 30,
    `paymentDelayDays` INTEGER NOT NULL DEFAULT 30,
    `fiscalYearStartMonth` INTEGER NOT NULL DEFAULT 1,
    `logo` LONGBLOB NULL,
    `logoMimeType` VARCHAR(191) NULL,
    `hoursPerDayHundredths` INTEGER NOT NULL DEFAULT 700,
    `annualOverheadCents` INTEGER NOT NULL DEFAULT 0,
    `annualOtherCostsCents` INTEGER NOT NULL DEFAULT 0,
    `equipmentValueCents` INTEGER NOT NULL DEFAULT 0,
    `equipmentYears` INTEGER NOT NULL DEFAULT 5,
    `equipmentDaysPerYear` INTEGER NOT NULL DEFAULT 100,
    `marginBasisPoints` INTEGER NOT NULL DEFAULT 1000,
    `receiptsFrom` VARCHAR(191) NOT NULL DEFAULT '',
    `setupCompletedAt` DATETIME(3) NULL,
    `smtpHost` VARCHAR(191) NOT NULL DEFAULT '',
    `smtpPort` INTEGER NOT NULL DEFAULT 587,
    `smtpSecure` BOOLEAN NOT NULL DEFAULT false,
    `smtpUser` VARCHAR(191) NOT NULL DEFAULT '',
    `smtpPassword` VARCHAR(1000) NOT NULL DEFAULT '',
    `smtpFrom` VARCHAR(191) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `StaffRate` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `hourlyCostCents` INTEGER NOT NULL,
    `billedSharePercent` INTEGER NOT NULL DEFAULT 50,
    `active` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(500) NOT NULL DEFAULT '',
    `role` ENUM('ADMIN', 'EDITOR', 'VIEWER') NOT NULL DEFAULT 'VIEWER',
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `UserToken` (
    `tokenHash` VARCHAR(191) NOT NULL,
    `userId` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Session` (
    `tokenHash` VARCHAR(191) NOT NULL,
    `userId` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `LoginAttempt` (
    `email` VARCHAR(191) NOT NULL,
    `failures` INTEGER NOT NULL DEFAULT 0,
    `lockedUntil` DATETIME(3) NULL,

    PRIMARY KEY (`email`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `FiscalYear` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(191) NOT NULL,
    `startDate` VARCHAR(191) NOT NULL,
    `endDate` VARCHAR(191) NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `FiscalYear_label_key`(`label`),
    UNIQUE INDEX `FiscalYear_startDate_key`(`startDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Account` (
    `code` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `custom` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `budgetLineId` INTEGER NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(191) NOT NULL,
    `kind` ENUM('EXPENSE', 'INCOME') NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `explanation` VARCHAR(2000) NOT NULL DEFAULT '',
    `keywords` VARCHAR(2000) NOT NULL DEFAULT '',
    `topic` VARCHAR(191) NOT NULL DEFAULT '',
    `isAsset` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Category_label_key`(`label`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Contact` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `kind` ENUM('SUPPLIER', 'CLIENT', 'BOTH') NOT NULL,
    `attention` VARCHAR(191) NOT NULL DEFAULT '',
    `address` VARCHAR(500) NOT NULL DEFAULT '',
    `zipCode` VARCHAR(191) NOT NULL DEFAULT '',
    `city` VARCHAR(191) NOT NULL DEFAULT '',
    `email` VARCHAR(191) NOT NULL DEFAULT '',
    `phone` VARCHAR(191) NOT NULL DEFAULT '',
    `siret` VARCHAR(191) NOT NULL DEFAULT '',
    `iban` VARCHAR(191) NOT NULL DEFAULT '',
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    `defaultCategoryId` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Contact_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Purchase` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(191) NOT NULL,
    `contactId` INTEGER NULL,
    `claimantName` VARCHAR(191) NOT NULL DEFAULT '',
    `label` VARCHAR(500) NOT NULL,
    `supplierRef` VARCHAR(191) NOT NULL DEFAULT '',
    `invoiceDate` VARCHAR(191) NOT NULL,
    `dueDate` VARCHAR(191) NULL,
    `amountCents` INTEGER NOT NULL,
    `categoryId` INTEGER NOT NULL,
    `paymentDate` VARCHAR(191) NULL,
    `paymentMethod` ENUM('TRANSFER', 'CARD', 'DIRECT_DEBIT', 'CHEQUE', 'CASH') NULL,
    `paymentReference` VARCHAR(191) NOT NULL DEFAULT '',
    `needsReview` BOOLEAN NOT NULL DEFAULT false,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Purchase_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `SalesDocument` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kind` ENUM('QUOTE', 'INVOICE', 'CREDIT_NOTE') NOT NULL,
    `number` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'ISSUED', 'ACCEPTED', 'REFUSED', 'INVOICED', 'PAID', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `contactId` INTEGER NOT NULL,
    `categoryId` INTEGER NOT NULL,
    `subject` VARCHAR(500) NOT NULL,
    `issueDate` VARCHAR(191) NOT NULL,
    `dueDate` VARCHAR(191) NOT NULL,
    `activityStart` VARCHAR(191) NOT NULL DEFAULT '',
    `activityEnd` VARCHAR(191) NOT NULL DEFAULT '',
    `location` VARCHAR(500) NOT NULL DEFAULT '',
    `participants` INTEGER NULL,
    `minParticipants` INTEGER NULL,
    `discountBasisPoints` INTEGER NOT NULL DEFAULT 0,
    `totalCents` INTEGER NOT NULL DEFAULT 0,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',
    `costing` MEDIUMTEXT NULL,
    `issuedSnapshot` MEDIUMTEXT NULL,
    `sourceId` INTEGER NULL,
    `paymentDate` VARCHAR(191) NULL,
    `paymentMethod` ENUM('TRANSFER', 'CARD', 'DIRECT_DEBIT', 'CHEQUE', 'CASH') NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SalesDocument_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `SalesLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `documentId` INTEGER NOT NULL,
    `position` INTEGER NOT NULL,
    `designation` VARCHAR(2000) NOT NULL,
    `quantityHundredths` INTEGER NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `unitPriceCents` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Attachment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchaseId` INTEGER NULL,
    `salesDocumentId` INTEGER NULL,
    `fileName` VARCHAR(500) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL,
    `sha256` VARCHAR(191) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `JournalEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `fiscalYearId` INTEGER NOT NULL,
    `number` INTEGER NOT NULL,
    `journal` VARCHAR(191) NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `label` VARCHAR(500) NOT NULL,
    `pieceRef` VARCHAR(191) NOT NULL,
    `pieceDate` VARCHAR(191) NOT NULL,
    `sourceType` VARCHAR(191) NOT NULL,
    `sourceId` INTEGER NOT NULL,
    `reversesId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `JournalEntry_reversesId_key`(`reversesId`),
    INDEX `JournalEntry_sourceType_sourceId_idx`(`sourceType`, `sourceId`),
    UNIQUE INDEX `JournalEntry_fiscalYearId_number_key`(`fiscalYearId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `JournalLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `entryId` INTEGER NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `auxCode` VARCHAR(191) NOT NULL DEFAULT '',
    `auxLabel` VARCHAR(500) NOT NULL DEFAULT '',
    `debitCents` INTEGER NOT NULL DEFAULT 0,
    `creditCents` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Sequence` (
    `key` VARCHAR(191) NOT NULL,
    `next` INTEGER NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `BankAccount` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bankId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NOT NULL,
    `number` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `accountCode` VARCHAR(191) NOT NULL,
    `balanceCents` INTEGER NOT NULL,
    `balanceDate` VARCHAR(191) NOT NULL,
    `knownSince` VARCHAR(191) NOT NULL,
    `statementSince` VARCHAR(191) NOT NULL DEFAULT '',

    UNIQUE INDEX `BankAccount_bankId_branchId_number_key`(`bankId`, `branchId`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `BankTransaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `accountId` INTEGER NOT NULL,
    `fitid` VARCHAR(191) NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `amountCents` INTEGER NOT NULL,
    `label` VARCHAR(500) NOT NULL,
    `reference` VARCHAR(500) NOT NULL DEFAULT '',
    `posted` BOOLEAN NOT NULL DEFAULT false,
    `ignored` BOOLEAN NOT NULL DEFAULT false,
    `archived` BOOLEAN NOT NULL DEFAULT false,
    `budgetLineId` INTEGER NULL,
    `budgetSource` VARCHAR(191) NOT NULL DEFAULT '',

    INDEX `BankTransaction_date_idx`(`date`),
    UNIQUE INDEX `BankTransaction_accountId_fitid_key`(`accountId`, `fitid`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `BankMatch` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transactionId` INTEGER NOT NULL,
    `purchaseId` INTEGER NULL,
    `salesDocumentId` INTEGER NULL,
    `operationId` INTEGER NULL,
    `paidByMatch` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `BankMatch_purchaseId_key`(`purchaseId`),
    UNIQUE INDEX `BankMatch_salesDocumentId_key`(`salesDocumentId`),
    UNIQUE INDEX `BankMatch_operationId_key`(`operationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `BankRule` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pattern` VARCHAR(191) NOT NULL,
    `minCents` INTEGER NOT NULL DEFAULT 0,
    `categoryId` INTEGER NULL,
    `accountCode` VARCHAR(191) NOT NULL DEFAULT '',
    `budgetLineId` INTEGER NULL,

    UNIQUE INDEX `BankRule_pattern_minCents_key`(`pattern`, `minCents`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `BudgetLine` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `section` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `role` ENUM('REVENUE', 'DIRECT_COST', 'EXTERNAL_COST', 'OTHER_INCOME', 'SUBSIDY', 'STAFF', 'DEPRECIATION', 'GRANT_RELEASE', 'FINANCIAL_INCOME', 'FINANCIAL_COST', 'EXCEPTIONAL', 'INVESTMENT', 'INVESTMENT_GRANT', 'LOAN_REPAYMENT', 'LOAN', 'OTHER_CASH') NOT NULL DEFAULT 'OTHER_CASH',
    `method` ENUM('REPLAY', 'BUDGET', 'ACTUAL') NOT NULL DEFAULT 'REPLAY',

    UNIQUE INDEX `BudgetLine_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `Budget` (
    `year` INTEGER NOT NULL,
    `lineId` INTEGER NOT NULL,
    `amountCents` INTEGER NULL,
    `actualCents` INTEGER NULL,

    PRIMARY KEY (`year`, `lineId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- CreateTable
CREATE TABLE `InvestmentItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `family` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `isAsset` BOOLEAN NOT NULL DEFAULT true,
    `year` INTEGER NOT NULL,
    `quarter` INTEGER NULL,
    `quantity` INTEGER NOT NULL,
    `unitPriceCents` INTEGER NOT NULL,
    `funding` VARCHAR(191) NOT NULL DEFAULT '',
    `depreciationYears` INTEGER NOT NULL DEFAULT 5,
    `priority` INTEGER NULL,
    `approved` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- AddForeignKey
ALTER TABLE `UserToken` ADD CONSTRAINT `UserToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Session` ADD CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Account` ADD CONSTRAINT `Account_budgetLineId_fkey` FOREIGN KEY (`budgetLineId`) REFERENCES `BudgetLine`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contact` ADD CONSTRAINT `Contact_defaultCategoryId_fkey` FOREIGN KEY (`defaultCategoryId`) REFERENCES `Category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Purchase` ADD CONSTRAINT `Purchase_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Purchase` ADD CONSTRAINT `Purchase_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesDocument` ADD CONSTRAINT `SalesDocument_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesDocument` ADD CONSTRAINT `SalesDocument_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesDocument` ADD CONSTRAINT `SalesDocument_sourceId_fkey` FOREIGN KEY (`sourceId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SalesLine` ADD CONSTRAINT `SalesLine_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `SalesDocument`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_salesDocumentId_fkey` FOREIGN KEY (`salesDocumentId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JournalEntry` ADD CONSTRAINT `JournalEntry_fiscalYearId_fkey` FOREIGN KEY (`fiscalYearId`) REFERENCES `FiscalYear`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JournalEntry` ADD CONSTRAINT `JournalEntry_reversesId_fkey` FOREIGN KEY (`reversesId`) REFERENCES `JournalEntry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JournalLine` ADD CONSTRAINT `JournalLine_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `JournalEntry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankTransaction` ADD CONSTRAINT `BankTransaction_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `BankAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankTransaction` ADD CONSTRAINT `BankTransaction_budgetLineId_fkey` FOREIGN KEY (`budgetLineId`) REFERENCES `BudgetLine`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_transactionId_fkey` FOREIGN KEY (`transactionId`) REFERENCES `BankTransaction`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankMatch` ADD CONSTRAINT `BankMatch_salesDocumentId_fkey` FOREIGN KEY (`salesDocumentId`) REFERENCES `SalesDocument`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankRule` ADD CONSTRAINT `BankRule_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankRule` ADD CONSTRAINT `BankRule_budgetLineId_fkey` FOREIGN KEY (`budgetLineId`) REFERENCES `BudgetLine`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Budget` ADD CONSTRAINT `Budget_lineId_fkey` FOREIGN KEY (`lineId`) REFERENCES `BudgetLine`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

