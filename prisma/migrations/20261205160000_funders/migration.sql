-- CreateTable
CREATE TABLE "Funder" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "patterns" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Funder_name_key" ON "Funder"("name");
