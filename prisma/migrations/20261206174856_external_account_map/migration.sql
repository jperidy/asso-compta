-- CreateTable
CREATE TABLE "ExternalAccountMap" (
    "system" TEXT NOT NULL,
    "sourceCode" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,

    PRIMARY KEY ("system", "sourceCode")
);
