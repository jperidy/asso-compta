-- CreateTable
CREATE TABLE "MailSender" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "replyTo" TEXT NOT NULL DEFAULT '',
    "isDefault" BOOLEAN NOT NULL DEFAULT false
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MailCampaign" (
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
    "senderId" INTEGER,
    "renderedHtml" TEXT NOT NULL DEFAULT '',
    "renderedText" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MailCampaign_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MailCampaign_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "MailSender" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MailCampaign" ("addressesReviewedAt", "addressesReviewedBy", "audienceIds", "authorId", "body", "createdAt", "finishedAt", "id", "pausedReason", "preview", "renderedHtml", "renderedText", "signer", "startedAt", "state", "subject") SELECT "addressesReviewedAt", "addressesReviewedBy", "audienceIds", "authorId", "body", "createdAt", "finishedAt", "id", "pausedReason", "preview", "renderedHtml", "renderedText", "signer", "startedAt", "state", "subject" FROM "MailCampaign";
DROP TABLE "MailCampaign";
ALTER TABLE "new_MailCampaign" RENAME TO "MailCampaign";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "MailSender_email_key" ON "MailSender"("email");

-- The address of the e-mail settings becomes the first sender
INSERT INTO "MailSender" ("name", "email", "replyTo", "isDefault") SELECT "name", "smtpFrom", "mailReplyTo", 1 FROM "Organization" WHERE "smtpFrom" IS NOT NULL AND "smtpFrom" <> '';
