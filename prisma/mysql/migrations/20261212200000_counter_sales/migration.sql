ALTER TABLE `SalesDocument` ADD COLUMN `counter` BOOLEAN NOT NULL DEFAULT false;
UPDATE `Organization` SET `disabledModules` = CASE WHEN `disabledModules` = '' THEN 'comptoir' ELSE CONCAT(`disabledModules`, ',comptoir') END;
