-- CreateTable
CREATE TABLE `Funder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `patterns` VARCHAR(1000) NOT NULL,

    UNIQUE INDEX `Funder_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
