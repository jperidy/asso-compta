-- Audiences are only made by hand from now on: the predefined ones go, except those a message uses
DELETE FROM `MailAudience` WHERE `predefined` = true AND NOT EXISTS (
    SELECT 1 FROM `MailCampaign` c WHERE CONCAT(',', c.`audienceIds`, ',') LIKE CONCAT('%,', `MailAudience`.`id`, ',%')
);

-- AlterTable
ALTER TABLE `MailAudience` DROP COLUMN `predefined`;
