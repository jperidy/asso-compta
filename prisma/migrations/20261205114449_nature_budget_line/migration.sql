-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Account" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "custom" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "budgetLineId" INTEGER,
    CONSTRAINT "Account_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "BudgetLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Account" ("active", "code", "custom", "label") SELECT "active", "code", "custom", "label" FROM "Account";
DROP TABLE "Account";
ALTER TABLE "new_Account" RENAME TO "Account";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Clearer names: "durable" did not say that these are fixed assets
UPDATE "Category" SET "label" = 'Immobilisation : matériel et machines', "explanation" = 'Bateau, moteur, remorque… gardé plusieurs années. Pas une réparation ni un petit achat.' WHERE "label" = 'Matériel et machines (durable)';
UPDATE "Category" SET "label" = 'Immobilisation : véhicules', "explanation" = 'Achat d’un véhicule gardé plusieurs années. Pas son carburant ni son entretien.' WHERE "label" = 'Matériel de transport (durable)';
UPDATE "Category" SET "label" = 'Immobilisation : matériel informatique et de bureau', "explanation" = 'Ordinateur, imprimante… gardé plusieurs années. Pas un abonnement ni une facture de téléphone.' WHERE "label" = 'Informatique et bureau (durable)';
UPDATE "Category" SET "label" = 'Immobilisation : mobilier', "explanation" = 'Meubles gardés plusieurs années.' WHERE "label" = 'Mobilier (durable)';
