-- AlterTable
ALTER TABLE "Employee" ADD COLUMN "leaveBalanceDate" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Employee" ADD COLUMN "leaveBalanceHundredths" INTEGER NOT NULL DEFAULT 0;
