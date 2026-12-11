ALTER TABLE "InvoicePayment" ADD COLUMN "inHand" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InvoicePayment" ADD COLUMN "depositOperationId" INTEGER;
