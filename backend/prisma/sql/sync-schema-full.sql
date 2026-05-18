-- Synchronise la base avec prisma/schema.prisma (colonnes + index manquants).
-- Docker (churchbassam sur 3308) :
--   docker compose exec -T db mariadb -uroot -prootsecret churchbassam < prisma/sql/sync-schema-full.sql

-- ─── User : secrétaire de communauté ───
ALTER TABLE `User` ADD COLUMN IF NOT EXISTS `communauteZone` VARCHAR(191) NULL;
ALTER TABLE `User` ADD COLUMN IF NOT EXISTS `parentUserId`   INT          NULL;

-- ─── Fidele : école du dimanche, famille, communauté ───
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `categorie`             ENUM('ECOLE_DIMANCHE','ADULTE') NOT NULL DEFAULT 'ADULTE';
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `statutFamilialEnfant`  ENUM('ORPHELIN','A_UN_OU_DEUX_PARENTS') NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `orphelinDetail`        VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `classeEcoleDimanche`   VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `responsableClasse`     VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `parentNomTuteur`       VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `parentContact`         VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `parentAdresse`         VARCHAR(191) NULL;
ALTER TABLE `Fidele` ADD COLUMN IF NOT EXISTS `famille`               VARCHAR(191) NULL;

-- ─── Culte : effectifs et dirigeant ───
ALTER TABLE `Culte` ADD COLUMN IF NOT EXISTS `dirigeant`   VARCHAR(191) NULL;
ALTER TABLE `Culte` ADD COLUMN IF NOT EXISTS `nbPresents`  INT          NULL;
ALTER TABLE `Culte` ADD COLUMN IF NOT EXISTS `nbVisiteurs` INT          NULL;

-- ─── Index ignorés (s'ils existent déjà) ───
CREATE INDEX IF NOT EXISTS `Fidele_nomPrenoms_idx`            ON `Fidele`(`nomPrenoms`);
CREATE INDEX IF NOT EXISTS `Fidele_categorie_idx`             ON `Fidele`(`categorie`);
CREATE INDEX IF NOT EXISTS `Fidele_classeEcoleDimanche_idx`   ON `Fidele`(`classeEcoleDimanche`);
CREATE INDEX IF NOT EXISTS `Fidele_estActif_categorie_idx`    ON `Fidele`(`estActif`, `categorie`);
CREATE INDEX IF NOT EXISTS `Fidele_zone_idx`                  ON `Fidele`(`zone`);
CREATE INDEX IF NOT EXISTS `Fidele_genre_idx`                 ON `Fidele`(`genre`);
CREATE INDEX IF NOT EXISTS `Fidele_statutMatrimonial_idx`     ON `Fidele`(`statutMatrimonial`);
CREATE INDEX IF NOT EXISTS `Fidele_dateNaissance_idx`         ON `Fidele`(`dateNaissance`);
CREATE INDEX IF NOT EXISTS `Culte_date_idx`                   ON `Culte`(`date`);
CREATE INDEX IF NOT EXISTS `Presence_culteId_present_idx`     ON `Presence`(`culteId`, `present`);
CREATE INDEX IF NOT EXISTS `Offrande_culteId_idx`             ON `Offrande`(`culteId`);
CREATE INDEX IF NOT EXISTS `User_parentUserId_idx`            ON `User`(`parentUserId`);

-- ─── Clé étrangère parentUserId (suppression si présente, puis recréation) ───
ALTER TABLE `User` DROP FOREIGN KEY IF EXISTS `User_parentUserId_fkey`;
ALTER TABLE `User`
  ADD CONSTRAINT `User_parentUserId_fkey`
  FOREIGN KEY (`parentUserId`)
  REFERENCES `User`(`id`)
  ON DELETE SET NULL
  ON UPDATE CASCADE;