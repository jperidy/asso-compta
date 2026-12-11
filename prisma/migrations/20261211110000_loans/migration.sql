CREATE TABLE "Loan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "lender" TEXT NOT NULL DEFAULT '',
    "principalCents" INTEGER NOT NULL,
    "startDate" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT ''
);

CREATE TABLE "LoanInstalment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "loanId" INTEGER NOT NULL,
    "dueDate" TEXT NOT NULL,
    "principalCents" INTEGER NOT NULL,
    "interestCents" INTEGER NOT NULL,
    CONSTRAINT "LoanInstalment_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "LoanInstalment_loanId_idx" ON "LoanInstalment"("loanId");
