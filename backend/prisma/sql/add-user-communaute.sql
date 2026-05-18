-- Colonnes secrétaire de communauté sur la table User (alignées sur prisma/schema.prisma).
-- À exécuter si « The column User.communauteZone does not exist » (P2022) alors que prisma db push échoue.
--
-- Exemple (Docker) :
--   docker compose exec -T db mariadb -uchurchbassam -pchurchbassam churchbassam < prisma/sql/add-user-communaute.sql
-- Exemple (client mysql sur l’hôte, port 3308) :
--   mysql -h127.0.0.1 -P3308 -uchurchbassam -pchurchbassam churchbassam < prisma/sql/add-user-communaute.sql

ALTER TABLE `User` ADD COLUMN IF NOT EXISTS `communauteZone` VARCHAR(191) NULL;
ALTER TABLE `User` ADD COLUMN IF NOT EXISTS `parentUserId` INT NULL;
