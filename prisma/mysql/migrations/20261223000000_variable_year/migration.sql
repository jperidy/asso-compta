ALTER TABLE `BudgetVariable` ADD COLUMN `year` INTEGER NOT NULL DEFAULT 0;
UPDATE `BudgetVariable` SET `year` = COALESCE((SELECT MIN(`b`.`year`) FROM `Budget` `b` WHERE `b`.`quantityVariableId` = `BudgetVariable`.`id` OR `b`.`priceVariableId` = `BudgetVariable`.`id`), YEAR(CURDATE()));
DROP INDEX `BudgetVariable_name_key` ON `BudgetVariable`;
CREATE UNIQUE INDEX `BudgetVariable_year_name_key` ON `BudgetVariable`(`year`, `name`);
