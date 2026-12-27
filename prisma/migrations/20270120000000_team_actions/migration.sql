-- CreateTable
CREATE TABLE "TeamMember" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "userId" INTEGER,
    "employeeId" INTEGER,
    "personId" INTEGER,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "summary" BOOLEAN NOT NULL DEFAULT true,
    "summaryWeek" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamMember_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL DEFAULT '',
    "responsibleId" INTEGER NOT NULL,
    "closedOn" TEXT NOT NULL DEFAULT '',
    "keepNote" TEXT NOT NULL DEFAULT '',
    "changeNote" TEXT NOT NULL DEFAULT '',
    "cancelReason" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "TeamEvent_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "TeamMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamAction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "nature" TEXT NOT NULL DEFAULT 'ORGANISATION',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "responsibleId" INTEGER,
    "proposedId" INTEGER,
    "dueDate" TEXT NOT NULL DEFAULT '',
    "firstDueDate" TEXT NOT NULL DEFAULT '',
    "dueMoves" INTEGER NOT NULL DEFAULT 0,
    "dueFollows" BOOLEAN NOT NULL DEFAULT false,
    "assignedOn" TEXT NOT NULL DEFAULT '',
    "movedOn" TEXT NOT NULL DEFAULT '',
    "formerId" INTEGER,
    "formerOn" TEXT NOT NULL DEFAULT '',
    "estimatedMinutes" INTEGER NOT NULL,
    "spentMinutes" INTEGER,
    "waitReason" TEXT NOT NULL DEFAULT '',
    "remindDate" TEXT NOT NULL DEFAULT '',
    "doneDate" TEXT NOT NULL DEFAULT '',
    "cancelReason" TEXT NOT NULL DEFAULT '',
    "repeatMonths" INTEGER NOT NULL DEFAULT 0,
    "repeatDay" INTEGER NOT NULL DEFAULT 0,
    "repeated" BOOLEAN NOT NULL DEFAULT false,
    "eventId" INTEGER,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "waived" BOOLEAN NOT NULL DEFAULT false,
    "afterEvent" BOOLEAN NOT NULL DEFAULT false,
    "parentId" INTEGER,
    "afterId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TeamAction_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "TeamMember" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_proposedId_fkey" FOREIGN KEY ("proposedId") REFERENCES "TeamMember" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "TeamEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "TeamAction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_afterId_fkey" FOREIGN KEY ("afterId") REFERENCES "TeamAction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamActionWatcher" (
    "actionId" INTEGER NOT NULL,
    "memberId" INTEGER NOT NULL,

    PRIMARY KEY ("actionId", "memberId"),
    CONSTRAINT "TeamActionWatcher_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamActionWatcher_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "TeamMember" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamActionSlot" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "actionId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    CONSTRAINT "TeamActionSlot_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamActionNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "actionId" INTEGER NOT NULL,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "authorName" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL,
    CONSTRAINT "TeamActionNote_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReservedTime" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "memberId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    CONSTRAINT "ReservedTime_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "TeamMember" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SchoolHoliday" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "zone" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_EquipmentEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "equipmentId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "planned" BOOLEAN NOT NULL DEFAULT false,
    "costCents" INTEGER,
    "purchaseId" INTEGER,
    "transactionId" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "shareGroup" TEXT,
    "actionId" INTEGER,
    CONSTRAINT "EquipmentEvent_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "BankTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EquipmentEvent_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "TeamAction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_EquipmentEvent" ("costCents", "date", "equipmentId", "id", "kind", "label", "notes", "planned", "purchaseId", "shareGroup", "transactionId") SELECT "costCents", "date", "equipmentId", "id", "kind", "label", "notes", "planned", "purchaseId", "shareGroup", "transactionId" FROM "EquipmentEvent";
DROP TABLE "EquipmentEvent";
ALTER TABLE "new_EquipmentEvent" RENAME TO "EquipmentEvent";
CREATE INDEX "EquipmentEvent_equipmentId_idx" ON "EquipmentEvent"("equipmentId");
CREATE INDEX "EquipmentEvent_shareGroup_idx" ON "EquipmentEvent"("shareGroup");
CREATE INDEX "EquipmentEvent_actionId_idx" ON "EquipmentEvent"("actionId");
CREATE TABLE "new_PushConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,
    "cronToken" TEXT NOT NULL,
    "lastRunDay" TEXT NOT NULL DEFAULT '',
    "lastSummaryWeek" TEXT NOT NULL DEFAULT '',
    "schoolHolidaysDay" TEXT NOT NULL DEFAULT '',
    "schoolHolidaysError" TEXT NOT NULL DEFAULT ''
);
INSERT INTO "new_PushConfig" ("cronToken", "id", "lastRunDay", "privateKey", "publicKey") SELECT "cronToken", "id", "lastRunDay", "privateKey", "publicKey" FROM "PushConfig";
DROP TABLE "PushConfig";
ALTER TABLE "new_PushConfig" RENAME TO "PushConfig";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_userId_key" ON "TeamMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_employeeId_key" ON "TeamMember"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_personId_key" ON "TeamMember"("personId");

-- CreateIndex
CREATE INDEX "TeamEvent_startDate_idx" ON "TeamEvent"("startDate");

-- CreateIndex
CREATE INDEX "TeamEvent_responsibleId_idx" ON "TeamEvent"("responsibleId");

-- CreateIndex
CREATE INDEX "TeamAction_status_dueDate_idx" ON "TeamAction"("status", "dueDate");

-- CreateIndex
CREATE INDEX "TeamAction_responsibleId_idx" ON "TeamAction"("responsibleId");

-- CreateIndex
CREATE INDEX "TeamAction_proposedId_idx" ON "TeamAction"("proposedId");

-- CreateIndex
CREATE INDEX "TeamAction_eventId_idx" ON "TeamAction"("eventId");

-- CreateIndex
CREATE INDEX "TeamAction_parentId_idx" ON "TeamAction"("parentId");

-- CreateIndex
CREATE INDEX "TeamAction_afterId_idx" ON "TeamAction"("afterId");

-- CreateIndex
CREATE INDEX "TeamActionWatcher_memberId_idx" ON "TeamActionWatcher"("memberId");

-- CreateIndex
CREATE INDEX "TeamActionSlot_date_idx" ON "TeamActionSlot"("date");

-- CreateIndex
CREATE UNIQUE INDEX "TeamActionSlot_actionId_date_key" ON "TeamActionSlot"("actionId", "date");

-- CreateIndex
CREATE INDEX "TeamActionNote_actionId_idx" ON "TeamActionNote"("actionId");

-- CreateIndex
CREATE INDEX "ReservedTime_memberId_date_idx" ON "ReservedTime"("memberId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolHoliday_zone_startDate_key" ON "SchoolHoliday"("zone", "startDate");

-- Whoever had an access to the team application gets the same one on its actions
UPDATE "User" SET "access" = "access" || ',actions:write' WHERE ',' || "access" || ',' LIKE '%,equipe:write,%';
UPDATE "User" SET "access" = "access" || ',actions:limited' WHERE ',' || "access" || ',' LIKE '%,equipe:limited,%';
UPDATE "User" SET "access" = "access" || ',actions:read' WHERE ',' || "access" || ',' LIKE '%,equipe:read,%';

-- An optional part: an installation already in use turns it on in the settings
UPDATE "Organization" SET "disabledModules" = CASE "disabledModules" WHEN '' THEN 'actions' ELSE "disabledModules" || ',actions' END;
