-- À exécuter en tant que root MySQL/MariaDB si vous utilisez une instance locale
-- (pas le conteneur Docker déjà configuré avec ces identifiants).
--
--   mysql -u root -p < prisma/sql/create-mysql-user.sql
--
-- Doit correspondre à DATABASE_URL dans backend/.env :
-- mysql://churchbassam:churchbassam@localhost:3306/churchbassam

CREATE DATABASE IF NOT EXISTS `churchbassam`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'churchbassam'@'localhost' IDENTIFIED BY 'churchbassam';
GRANT ALL PRIVILEGES ON `churchbassam`.* TO 'churchbassam'@'localhost';

CREATE USER IF NOT EXISTS 'churchbassam'@'127.0.0.1' IDENTIFIED BY 'churchbassam';
GRANT ALL PRIVILEGES ON `churchbassam`.* TO 'churchbassam'@'127.0.0.1';

FLUSH PRIVILEGES;
