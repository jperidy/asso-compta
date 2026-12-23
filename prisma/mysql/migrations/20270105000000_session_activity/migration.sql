-- A session records when it was last used, so that one left alone ends; those open now count from their start
ALTER TABLE `Session` ADD COLUMN `lastSeenAt` DATETIME(3) NULL;
