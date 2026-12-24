-- An allocation can target a free selection of equipment
ALTER TABLE `CostAllocation` MODIFY `targetKind` ENUM('EQUIPMENT', 'ASSEMBLY', 'FLEET', 'CATEGORY', 'SELECTION') NOT NULL;
