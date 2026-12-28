-- CreateTable
CREATE TABLE "TeamActionDependency" (
    "actionId" INTEGER NOT NULL,
    "beforeId" INTEGER NOT NULL,

    PRIMARY KEY ("actionId", "beforeId"),
    CONSTRAINT "TeamActionDependency_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamActionDependency_beforeId_fkey" FOREIGN KEY ("beforeId") REFERENCES "TeamAction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- The single action waited for becomes the first of several
INSERT INTO "TeamActionDependency" ("actionId", "beforeId") SELECT "id", "afterId" FROM "TeamAction" WHERE "afterId" IS NOT NULL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TeamAction" (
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
    "firstEstimatedMinutes" INTEGER NOT NULL DEFAULT 0,
    "lateSince" TEXT NOT NULL DEFAULT '',
    "spentMinutes" INTEGER,
    "waitReason" TEXT NOT NULL DEFAULT '',
    "remindDate" TEXT NOT NULL DEFAULT '',
    "doneDate" TEXT NOT NULL DEFAULT '',
    "cancelReason" TEXT NOT NULL DEFAULT '',
    "repeatDays" INTEGER NOT NULL DEFAULT 0,
    "repeatMonths" INTEGER NOT NULL DEFAULT 0,
    "rhythmDate" TEXT NOT NULL DEFAULT '',
    "repeatDay" INTEGER NOT NULL DEFAULT 0,
    "repeatWeekdays" TEXT NOT NULL DEFAULT '',
    "repeatRank" INTEGER NOT NULL DEFAULT 0,
    "repeatUntil" TEXT NOT NULL DEFAULT '',
    "repeated" BOOLEAN NOT NULL DEFAULT false,
    "eventId" INTEGER,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "waived" BOOLEAN NOT NULL DEFAULT false,
    "afterEvent" BOOLEAN NOT NULL DEFAULT false,
    "parentId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TeamAction_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "TeamMember" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_proposedId_fkey" FOREIGN KEY ("proposedId") REFERENCES "TeamMember" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "TeamEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TeamAction_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "TeamAction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_TeamAction" ("afterEvent", "assignedOn", "cancelReason", "createdAt", "description", "doneDate", "dueDate", "dueFollows", "dueMoves", "estimatedMinutes", "eventId", "firstDueDate", "firstEstimatedMinutes", "formerId", "formerOn", "id", "lateSince", "movedOn", "nature", "parentId", "proposedId", "remindDate", "repeatDay", "repeatDays", "repeatMonths", "repeated", "required", "responsibleId", "rhythmDate", "spentMinutes", "status", "title", "waitReason", "waived") SELECT "afterEvent", "assignedOn", "cancelReason", "createdAt", "description", "doneDate", "dueDate", "dueFollows", "dueMoves", "estimatedMinutes", "eventId", "firstDueDate", "firstEstimatedMinutes", "formerId", "formerOn", "id", "lateSince", "movedOn", "nature", "parentId", "proposedId", "remindDate", "repeatDay", "repeatDays", "repeatMonths", "repeated", "required", "responsibleId", "rhythmDate", "spentMinutes", "status", "title", "waitReason", "waived" FROM "TeamAction";
DROP TABLE "TeamAction";
ALTER TABLE "new_TeamAction" RENAME TO "TeamAction";
CREATE INDEX "TeamAction_status_dueDate_idx" ON "TeamAction"("status", "dueDate");
CREATE INDEX "TeamAction_responsibleId_idx" ON "TeamAction"("responsibleId");
CREATE INDEX "TeamAction_proposedId_idx" ON "TeamAction"("proposedId");
CREATE INDEX "TeamAction_eventId_idx" ON "TeamAction"("eventId");
CREATE INDEX "TeamAction_parentId_idx" ON "TeamAction"("parentId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "TeamActionDependency_beforeId_idx" ON "TeamActionDependency"("beforeId");

