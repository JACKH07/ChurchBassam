-- Colonne attendue par Prisma (model Fidele.famille) mais parfois absente si la base
-- a été créée avant cette évolution. Exécuter sur la base utilisée par DATABASE_URL.
--
-- Usage (Docker) :
--   docker compose exec -T db mariadb -uchurchbassam -pchurchbassam churchbassam < prisma/sql/add-famille-column.sql
--
-- Usage (mysql client) :
--   mysql -u ... -p churchbassam < prisma/sql/add-famille-column.sql

USE `churchbassam`;

SET @db := DATABASE();
SET @exists := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'Fidele' AND COLUMN_NAME = 'famille'
);
SET @sql := IF(
  @exists = 0,
  'ALTER TABLE `Fidele` ADD COLUMN `famille` VARCHAR(191) NULL',
  'SELECT ''Colonne Fidele.famille déjà présente'' AS message'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
