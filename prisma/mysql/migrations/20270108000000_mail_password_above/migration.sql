ALTER TABLE `Organization` ADD COLUMN `mailPasswordAbove` INTEGER NOT NULL DEFAULT 20;

-- The new Communication application is open to the administrators already in place
UPDATE `User` SET `access` = CONCAT(`access`, ',communication:write') WHERE `access` LIKE '%administration:write%' AND `access` NOT LIKE '%communication:%';
