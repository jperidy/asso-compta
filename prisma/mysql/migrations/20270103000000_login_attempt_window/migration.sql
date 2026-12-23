-- Failed logins are counted within a time window; the counters kept so far were keyed by e-mail address alone and are dropped
DELETE FROM `LoginAttempt`;
ALTER TABLE `LoginAttempt` ADD COLUMN `firstFailureAt` DATETIME(3) NULL;
