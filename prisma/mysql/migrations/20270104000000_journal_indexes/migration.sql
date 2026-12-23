-- Lines are read by entry and by account: indexes on the foreign keys most read, and on the account. Creating each one makes the engine drop the index its constraint had made, so none is kept twice
CREATE INDEX `JournalLine_accountCode_entryId_idx` ON `JournalLine`(`accountCode`, `entryId`);
CREATE INDEX `Attachment_agreementId_idx` ON `Attachment`(`agreementId`);
CREATE INDEX `Attachment_draftId_idx` ON `Attachment`(`draftId`);
CREATE INDEX `Attachment_equipmentId_idx` ON `Attachment`(`equipmentId`);
CREATE INDEX `Attachment_journalEntryId_idx` ON `Attachment`(`journalEntryId`);
CREATE INDEX `Attachment_productId_idx` ON `Attachment`(`productId`);
CREATE INDEX `Attachment_purchaseId_idx` ON `Attachment`(`purchaseId`);
CREATE INDEX `Attachment_receiptId_idx` ON `Attachment`(`receiptId`);
CREATE INDEX `Attachment_salesDocumentId_idx` ON `Attachment`(`salesDocumentId`);
CREATE INDEX `BankMatch_transactionId_idx` ON `BankMatch`(`transactionId`);
CREATE INDEX `JournalLine_entryId_idx` ON `JournalLine`(`entryId`);
CREATE INDEX `Purchase_contactId_idx` ON `Purchase`(`contactId`);
CREATE INDEX `SalesDocument_contactId_idx` ON `SalesDocument`(`contactId`);
CREATE INDEX `SalesLine_documentId_idx` ON `SalesLine`(`documentId`);
CREATE INDEX `SalesPayment_documentId_idx` ON `SalesPayment`(`documentId`);
CREATE INDEX `Session_userId_idx` ON `Session`(`userId`);
CREATE INDEX `UserToken_userId_idx` ON `UserToken`(`userId`);
