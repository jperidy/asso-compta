-- A funder and a loan may point to the organisation as a contact; every existing row keeps its text and gets no contact
ALTER TABLE `Funder` ADD COLUMN `contactId` INTEGER NULL;
ALTER TABLE `Loan` ADD COLUMN `contactId` INTEGER NULL;
CREATE INDEX `Funder_contactId_fkey` ON `Funder`(`contactId`);
CREATE INDEX `Loan_contactId_fkey` ON `Loan`(`contactId`);
ALTER TABLE `Funder` ADD CONSTRAINT `Funder_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Loan` ADD CONSTRAINT `Loan_contactId_fkey` FOREIGN KEY (`contactId`) REFERENCES `Contact`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
