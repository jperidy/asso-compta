ALTER TABLE `Budget` ADD COLUMN `quantityVariableId` INTEGER NULL,
    ADD COLUMN `priceVariableId` INTEGER NULL,
    ADD COLUMN `formulaSign` INTEGER NOT NULL DEFAULT 1;

ALTER TABLE `Budget` ADD CONSTRAINT `Budget_quantityVariableId_fkey` FOREIGN KEY (`quantityVariableId`) REFERENCES `BudgetVariable`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Budget` ADD CONSTRAINT `Budget_priceVariableId_fkey` FOREIGN KEY (`priceVariableId`) REFERENCES `BudgetVariable`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
