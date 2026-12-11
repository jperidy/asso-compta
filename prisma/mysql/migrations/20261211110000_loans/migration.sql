CREATE TABLE `Loan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(500) NOT NULL,
    `lender` VARCHAR(191) NOT NULL DEFAULT '',
    `principalCents` INTEGER NOT NULL,
    `startDate` VARCHAR(191) NOT NULL,
    `notes` VARCHAR(2000) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE `LoanInstalment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `loanId` INTEGER NOT NULL,
    `dueDate` VARCHAR(191) NOT NULL,
    `principalCents` INTEGER NOT NULL,
    `interestCents` INTEGER NOT NULL,

    INDEX `LoanInstalment_loanId_idx`(`loanId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

ALTER TABLE `LoanInstalment` ADD CONSTRAINT `LoanInstalment_loanId_fkey` FOREIGN KEY (`loanId`) REFERENCES `Loan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
