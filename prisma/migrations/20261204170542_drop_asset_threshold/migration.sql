/*
  Warnings:

  - You are about to drop the column `assetThresholdCents` on the `Organization` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Organization" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "zipCode" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "siret" TEXT NOT NULL DEFAULT '',
    "apeCode" TEXT NOT NULL DEFAULT '',
    "extraRegistration" TEXT NOT NULL DEFAULT '',
    "vatMention" TEXT NOT NULL DEFAULT 'Association non soumise à la TVA.',
    "paymentTerms" TEXT NOT NULL DEFAULT 'Paiement à réception de la facture.',
    "latePaymentTerms" TEXT NOT NULL DEFAULT '',
    "bankDetails" TEXT NOT NULL DEFAULT '',
    "quoteConditions" TEXT NOT NULL DEFAULT 'Pour valider ce devis, merci de nous le retourner daté et signé, avec la mention « Bon pour accord ».',
    "quoteValidityDays" INTEGER NOT NULL DEFAULT 30,
    "paymentDelayDays" INTEGER NOT NULL DEFAULT 30,
    "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 1,
    "logo" BLOB,
    "logoMimeType" TEXT,
    "hoursPerDayHundredths" INTEGER NOT NULL DEFAULT 700,
    "annualOverheadCents" INTEGER NOT NULL DEFAULT 0,
    "annualOtherCostsCents" INTEGER NOT NULL DEFAULT 0,
    "equipmentValueCents" INTEGER NOT NULL DEFAULT 0,
    "equipmentYears" INTEGER NOT NULL DEFAULT 5,
    "equipmentDaysPerYear" INTEGER NOT NULL DEFAULT 100,
    "marginBasisPoints" INTEGER NOT NULL DEFAULT 1000
);
INSERT INTO "new_Organization" ("address", "annualOtherCostsCents", "annualOverheadCents", "apeCode", "bankDetails", "city", "email", "equipmentDaysPerYear", "equipmentValueCents", "equipmentYears", "extraRegistration", "fiscalYearStartMonth", "hoursPerDayHundredths", "id", "latePaymentTerms", "logo", "logoMimeType", "marginBasisPoints", "name", "paymentDelayDays", "paymentTerms", "phone", "quoteConditions", "quoteValidityDays", "siret", "vatMention", "zipCode") SELECT "address", "annualOtherCostsCents", "annualOverheadCents", "apeCode", "bankDetails", "city", "email", "equipmentDaysPerYear", "equipmentValueCents", "equipmentYears", "extraRegistration", "fiscalYearStartMonth", "hoursPerDayHundredths", "id", "latePaymentTerms", "logo", "logoMimeType", "marginBasisPoints", "name", "paymentDelayDays", "paymentTerms", "phone", "quoteConditions", "quoteValidityDays", "siret", "vatMention", "zipCode" FROM "Organization";
DROP TABLE "Organization";
ALTER TABLE "new_Organization" RENAME TO "Organization";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
