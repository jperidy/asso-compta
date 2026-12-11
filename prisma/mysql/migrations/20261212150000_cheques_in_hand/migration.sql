ALTER TABLE `InvoicePayment` ADD COLUMN `inHand` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `depositOperationId` INTEGER NULL;
