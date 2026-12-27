-- AlterTable
ALTER TABLE "MailCampaign" ADD COLUMN "groupIds" TEXT NOT NULL DEFAULT '';

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MailGroupMember" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "groupId" INTEGER NOT NULL,
    "personId" INTEGER,
    "contactId" INTEGER,
    "email" TEXT,
    "name" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "MailGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "MailGroup" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailGroupMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MailGroupMember_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_MailGroupMember" ("groupId", "id", "personId") SELECT "groupId", "id", "personId" FROM "MailGroupMember";
DROP TABLE "MailGroupMember";
ALTER TABLE "new_MailGroupMember" RENAME TO "MailGroupMember";
CREATE UNIQUE INDEX "MailGroupMember_groupId_personId_key" ON "MailGroupMember"("groupId", "personId");
CREATE UNIQUE INDEX "MailGroupMember_groupId_contactId_key" ON "MailGroupMember"("groupId", "contactId");
CREATE UNIQUE INDEX "MailGroupMember_groupId_email_key" ON "MailGroupMember"("groupId", "email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
