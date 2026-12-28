-- CreateTable
CREATE TABLE "PayrollSheet" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "bonusCents" INTEGER NOT NULL DEFAULT 0,
    "bonusLabel" TEXT NOT NULL DEFAULT '',
    "advanceCents" INTEGER NOT NULL DEFAULT 0,
    "expensesCents" INTEGER NOT NULL DEFAULT 0,
    "transportCents" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "closedOn" TEXT NOT NULL DEFAULT '',
    "closedBy" TEXT NOT NULL DEFAULT '',
    "closedLines" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "PayrollSheet_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PayrollSheet_employeeId_month_key" ON "PayrollSheet"("employeeId", "month");
