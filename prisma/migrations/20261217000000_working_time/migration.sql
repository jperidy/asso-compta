ALTER TABLE "User" ADD COLUMN "timeAccess" TEXT NOT NULL DEFAULT '';

CREATE TABLE "Employee" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "userId" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Employee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "WorkContract" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "convention" TEXT NOT NULL DEFAULT 'SPORT',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL DEFAULT '',
    "weeklyMinutes" INTEGER NOT NULL,
    "annualMinutes" INTEGER NOT NULL,
    "modulated" BOOLEAN NOT NULL DEFAULT true,
    "leaveDays" INTEGER NOT NULL DEFAULT 25,
    CONSTRAINT "WorkContract_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "WorkDay" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "plannedMinutes" INTEGER NOT NULL DEFAULT 0,
    "workedMinutes" INTEGER,
    "absence" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "WorkDay_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "OvertimeDeclaration" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "compensation" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "declaredBy" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OvertimeDeclaration_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Employee_userId_key" ON "Employee"("userId");
CREATE INDEX "WorkContract_employeeId_idx" ON "WorkContract"("employeeId");
CREATE UNIQUE INDEX "WorkDay_employeeId_date_key" ON "WorkDay"("employeeId", "date");
CREATE INDEX "OvertimeDeclaration_employeeId_idx" ON "OvertimeDeclaration"("employeeId");

-- The module is offered switched off: an association turns it on when it wants it
UPDATE "Organization" SET "disabledModules" = CASE WHEN "disabledModules" = '' THEN 'temps' ELSE "disabledModules" || ',temps' END;
