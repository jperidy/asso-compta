-- CreateTable
CREATE TABLE "LandingAdjustment" (
    "year" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "remainingCents" INTEGER NOT NULL,
    "actualCents" INTEGER NOT NULL,

    PRIMARY KEY ("year", "key")
);
