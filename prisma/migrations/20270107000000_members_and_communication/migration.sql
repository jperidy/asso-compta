-- CreateTable
CREATE TABLE "Household" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Person" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "organisationType" TEXT NOT NULL DEFAULT '',
    "organisationName" TEXT NOT NULL DEFAULT '',
    "lastName" TEXT NOT NULL DEFAULT '',
    "firstName" TEXT NOT NULL DEFAULT '',
    "birthDate" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "mobile" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "zipCode" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT '',
    "passportNumber" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "benefactor" BOOLEAN NOT NULL DEFAULT false,
    "matchKey" TEXT NOT NULL,
    "editedFields" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "contactId" INTEGER,
    "payerId" INTEGER,
    "householdId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Person_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Person_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Person_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "personId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT '',
    "sourceTitle" TEXT NOT NULL DEFAULT '',
    "nature" TEXT NOT NULL,
    "category" TEXT,
    "purchasedAt" TEXT NOT NULL DEFAULT '',
    "number" TEXT NOT NULL DEFAULT '',
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "payer" TEXT NOT NULL DEFAULT '',
    "externalRef" TEXT NOT NULL DEFAULT '',
    "dedupeKey" TEXT NOT NULL,
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "batchId" INTEGER,
    CONSTRAINT "Subscription_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Subscription_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PersonOrder" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "personId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "orderedAt" TEXT NOT NULL DEFAULT '',
    "productName" TEXT NOT NULL DEFAULT '',
    "productType" TEXT NOT NULL DEFAULT '',
    "startDate" TEXT NOT NULL DEFAULT '',
    "batchId" INTEGER,
    CONSTRAINT "PersonOrder_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PersonOrder_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TitleRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "position" INTEGER NOT NULL,
    "typePattern" TEXT NOT NULL DEFAULT '',
    "titlePattern" TEXT NOT NULL DEFAULT '',
    "nature" TEXT NOT NULL,
    "category" TEXT
);

-- CreateTable
CREATE TABLE "MailAddress" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "email" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "statusReason" TEXT NOT NULL DEFAULT '',
    "statusAt" DATETIME,
    "statusBy" TEXT NOT NULL DEFAULT '',
    "inheritedFrom" TEXT NOT NULL DEFAULT '',
    "quality" TEXT NOT NULL DEFAULT 'UNPROVEN',
    "qualityReason" TEXT NOT NULL DEFAULT '',
    "checkedAt" DATETIME,
    "lastDeliveredAt" DATETIME,
    "heldAt" DATETIME,
    "heldBy" TEXT NOT NULL DEFAULT '',
    "heldReason" TEXT NOT NULL DEFAULT '',
    "heldNote" TEXT NOT NULL DEFAULT '',
    "confirmedAt" DATETIME,
    "confirmedBy" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MailGroup" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "MailGroupMember" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "groupId" INTEGER NOT NULL,
    "personId" INTEGER NOT NULL,
    CONSTRAINT "MailGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "MailGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailGroupMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MailAudience" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "criteria" TEXT NOT NULL,
    "predefined" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MailCampaign" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "subject" TEXT NOT NULL DEFAULT '',
    "preview" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "signer" TEXT NOT NULL DEFAULT '',
    "authorId" INTEGER NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "audienceIds" TEXT NOT NULL DEFAULT '',
    "addressesReviewedAt" DATETIME,
    "addressesReviewedBy" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "pausedReason" TEXT NOT NULL DEFAULT '',
    "renderedHtml" TEXT NOT NULL DEFAULT '',
    "renderedText" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MailCampaign_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MailRecipient" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "addressId" INTEGER NOT NULL,
    "people" TEXT NOT NULL DEFAULT '[]',
    "origin" TEXT NOT NULL DEFAULT 'AUDIENCE',
    "removed" BOOLEAN NOT NULL DEFAULT false,
    "removedBy" TEXT NOT NULL DEFAULT '',
    "removedAt" DATETIME,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL DEFAULT '',
    "messageId" TEXT NOT NULL DEFAULT '',
    "sentAt" DATETIME,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" DATETIME,
    "nextTryAt" DATETIME,
    CONSTRAINT "MailRecipient_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "MailCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailRecipient_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "MailAddress" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MailTestAddress" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MailTestAddress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MailTestSend" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentHash" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MailTestSend_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "MailCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BudgetVariable" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "valueHundredths" INTEGER NOT NULL,
    "unit" TEXT NOT NULL DEFAULT '',
    "explanation" TEXT NOT NULL DEFAULT ''
);
INSERT INTO "new_BudgetVariable" ("explanation", "id", "name", "unit", "valueHundredths", "year") SELECT "explanation", "id", "name", "unit", "valueHundredths", "year" FROM "BudgetVariable";
DROP TABLE "BudgetVariable";
ALTER TABLE "new_BudgetVariable" RENAME TO "BudgetVariable";
CREATE UNIQUE INDEX "BudgetVariable_year_name_key" ON "BudgetVariable"("year", "name");
CREATE TABLE "new_ImportBatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "system" TEXT NOT NULL,
    "fileNames" TEXT NOT NULL,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "documentCount" INTEGER NOT NULL,
    "paymentCount" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'SALES'
);
INSERT INTO "new_ImportBatch" ("documentCount", "fileNames", "id", "importedAt", "paymentCount", "system", "totalCents") SELECT "documentCount", "fileNames", "id", "importedAt", "paymentCount", "system", "totalCents" FROM "ImportBatch";
DROP TABLE "ImportBatch";
ALTER TABLE "new_ImportBatch" RENAME TO "ImportBatch";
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
    "rna" TEXT NOT NULL DEFAULT '',
    "purpose" TEXT NOT NULL DEFAULT '',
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
    "marginBasisPoints" INTEGER NOT NULL DEFAULT 1000,
    "receiptsFrom" TEXT NOT NULL DEFAULT '',
    "disabledModules" TEXT NOT NULL DEFAULT '',
    "lockedUntil" TEXT NOT NULL DEFAULT '',
    "axisLabel" TEXT NOT NULL DEFAULT 'Activité',
    "cashAlertDays" INTEGER NOT NULL DEFAULT 10,
    "cashWords" TEXT NOT NULL DEFAULT 'VERST, VERSEMENT, DEPOT, DEP, ESPECES, ESPECE, ESP, REMISE ESP, RETRAIT, DAB, AUTOMATE, GAB',
    "setupCompletedAt" DATETIME,
    "smtpHost" TEXT NOT NULL DEFAULT '',
    "smtpPort" INTEGER NOT NULL DEFAULT 587,
    "smtpSecure" BOOLEAN NOT NULL DEFAULT false,
    "smtpUser" TEXT NOT NULL DEFAULT '',
    "smtpPassword" TEXT NOT NULL DEFAULT '',
    "smtpFrom" TEXT NOT NULL DEFAULT '',
    "membershipStartMonth" INTEGER NOT NULL DEFAULT 1,
    "membershipStartDay" INTEGER NOT NULL DEFAULT 1,
    "membershipEndMonth" INTEGER NOT NULL DEFAULT 12,
    "membershipEndDay" INTEGER NOT NULL DEFAULT 31,
    "membershipEndNextYear" BOOLEAN NOT NULL DEFAULT false,
    "membershipGraceDays" INTEGER NOT NULL DEFAULT 0,
    "licenceStartMonth" INTEGER NOT NULL DEFAULT 1,
    "licenceStartDay" INTEGER NOT NULL DEFAULT 1,
    "licenceEndMonth" INTEGER NOT NULL DEFAULT 12,
    "licenceEndDay" INTEGER NOT NULL DEFAULT 31,
    "licenceEndNextYear" BOOLEAN NOT NULL DEFAULT false,
    "licenceGraceDays" INTEGER NOT NULL DEFAULT 0,
    "mailBrandColor" TEXT NOT NULL DEFAULT '#03797e',
    "mailAccentColor" TEXT NOT NULL DEFAULT '#d29e00',
    "mailSignature" TEXT NOT NULL DEFAULT '',
    "mailFooter" TEXT NOT NULL DEFAULT '',
    "mailReplyTo" TEXT NOT NULL DEFAULT '',
    "mailSiteUrl" TEXT NOT NULL DEFAULT '',
    "mailTestRequired" BOOLEAN NOT NULL DEFAULT true,
    "mailBatchSeconds" INTEGER NOT NULL DEFAULT 50,
    "mailDelayMs" INTEGER NOT NULL DEFAULT 2000,
    "mailMaxPerHour" INTEGER NOT NULL DEFAULT 150,
    "mailMaxPerDay" INTEGER NOT NULL DEFAULT 600,
    "mailBreakerPercent" INTEGER NOT NULL DEFAULT 5,
    "mailFillerWords" TEXT NOT NULL DEFAULT 'test, xxx, aaa, none, na, inconnu, sansemail, noemail, exemple, example, pasdemail'
);
INSERT INTO "new_Organization" ("address", "annualOtherCostsCents", "annualOverheadCents", "apeCode", "axisLabel", "bankDetails", "cashAlertDays", "cashWords", "city", "disabledModules", "email", "equipmentDaysPerYear", "equipmentValueCents", "equipmentYears", "extraRegistration", "fiscalYearStartMonth", "hoursPerDayHundredths", "id", "latePaymentTerms", "lockedUntil", "logo", "logoMimeType", "marginBasisPoints", "name", "paymentDelayDays", "paymentTerms", "phone", "purpose", "quoteConditions", "quoteValidityDays", "receiptsFrom", "rna", "setupCompletedAt", "siret", "smtpFrom", "smtpHost", "smtpPassword", "smtpPort", "smtpSecure", "smtpUser", "vatMention", "zipCode") SELECT "address", "annualOtherCostsCents", "annualOverheadCents", "apeCode", "axisLabel", "bankDetails", "cashAlertDays", "cashWords", "city", "disabledModules", "email", "equipmentDaysPerYear", "equipmentValueCents", "equipmentYears", "extraRegistration", "fiscalYearStartMonth", "hoursPerDayHundredths", "id", "latePaymentTerms", "lockedUntil", "logo", "logoMimeType", "marginBasisPoints", "name", "paymentDelayDays", "paymentTerms", "phone", "purpose", "quoteConditions", "quoteValidityDays", "receiptsFrom", "rna", "setupCompletedAt", "siret", "smtpFrom", "smtpHost", "smtpPassword", "smtpPort", "smtpSecure", "smtpUser", "vatMention", "zipCode" FROM "Organization";
DROP TABLE "Organization";
ALTER TABLE "new_Organization" RENAME TO "Organization";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Person_matchKey_key" ON "Person"("matchKey");

-- CreateIndex
CREATE INDEX "Person_lastName_idx" ON "Person"("lastName");

-- CreateIndex
CREATE INDEX "Person_householdId_idx" ON "Person"("householdId");

-- CreateIndex
CREATE INDEX "Person_contactId_idx" ON "Person"("contactId");

-- CreateIndex
CREATE INDEX "Subscription_year_idx" ON "Subscription"("year");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_personId_dedupeKey_key" ON "Subscription"("personId", "dedupeKey");

-- CreateIndex
CREATE INDEX "PersonOrder_year_idx" ON "PersonOrder"("year");

-- CreateIndex
CREATE UNIQUE INDEX "PersonOrder_personId_reference_productName_key" ON "PersonOrder"("personId", "reference", "productName");

-- CreateIndex
CREATE UNIQUE INDEX "MailAddress_email_key" ON "MailAddress"("email");

-- CreateIndex
CREATE UNIQUE INDEX "MailAddress_key_key" ON "MailAddress"("key");

-- CreateIndex
CREATE UNIQUE INDEX "MailGroup_name_key" ON "MailGroup"("name");

-- CreateIndex
CREATE UNIQUE INDEX "MailGroupMember_groupId_personId_key" ON "MailGroupMember"("groupId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "MailAudience_name_key" ON "MailAudience"("name");

-- CreateIndex
CREATE INDEX "MailRecipient_campaignId_state_idx" ON "MailRecipient"("campaignId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "MailRecipient_campaignId_addressId_key" ON "MailRecipient"("campaignId", "addressId");

-- CreateIndex
CREATE UNIQUE INDEX "MailTestAddress_userId_email_key" ON "MailTestAddress"("userId", "email");

-- CreateIndex
CREATE INDEX "MailTestSend_campaignId_idx" ON "MailTestSend"("campaignId");
