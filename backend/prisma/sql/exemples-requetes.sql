-- Prérequis : tables créées (import prisma/sql/init-schema.sql dans phpMyAdmin, ou : npx prisma db push dans backend/)

CREATE DATABASE IF NOT EXISTS `churchbassam`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `churchbassam`;

SELECT DATABASE() AS base_active;

SHOW TABLES;

SELECT TABLE_NAME AS table_name, TABLE_ROWS AS approx_rows
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME;

SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Fidele'
ORDER BY ORDINAL_POSITION;

SELECT `id`, `email`, `role`, `isActive`, `createdAt`
FROM `User`
ORDER BY `id`;

SELECT `role`, COUNT(*) AS nb
FROM `User`
WHERE `isActive` = TRUE
GROUP BY `role`
ORDER BY nb DESC;

SELECT COUNT(*) AS total_actifs
FROM `Fidele`
WHERE `estActif` = TRUE;

SELECT `zone`, COUNT(*) AS nb
FROM `Fidele`
WHERE `estActif` = TRUE
GROUP BY `zone`
ORDER BY nb DESC;

SELECT `id`, `codeMembre`, `nomPrenoms`, `genre`, `zone`, `contact`, `estBaptise`, `estActif`
FROM `Fidele`
ORDER BY `nomPrenoms`
LIMIT 50;

SELECT `codeMembre`, `nomPrenoms`, `dateNaissance`,
       DAY(`dateNaissance`) AS jour_anniversaire
FROM `Fidele`
WHERE `estActif` = TRUE
  AND `dateNaissance` IS NOT NULL
  AND MONTH(`dateNaissance`) = MONTH(CURRENT_DATE())
ORDER BY DAY(`dateNaissance`);

SELECT `estBaptise`, COUNT(*) AS nb
FROM `Fidele`
WHERE `estActif` = TRUE
GROUP BY `estBaptise`;

SELECT d.`id`, d.`nom`, d.`type`, COUNT(fd.`fideleId`) AS nb_membres
FROM `Departement` d
LEFT JOIN `FideleOnDepartement` fd ON fd.`departementId` = d.`id`
GROUP BY d.`id`, d.`nom`, d.`type`
ORDER BY d.`nom`;

SELECT f.`codeMembre`, f.`nomPrenoms`, fd.`role`, fd.`dateAdhesion`
FROM `FideleOnDepartement` fd
JOIN `Fidele` f ON f.`id` = fd.`fideleId`
WHERE fd.`departementId` = 1
ORDER BY f.`nomPrenoms`;

SELECT d.`nom` AS departement, f.`codeMembre`, f.`nomPrenoms`
FROM `Departement` d
LEFT JOIN `Fidele` f ON f.`id` = d.`responsableId`
ORDER BY d.`nom`;

SELECT c.`id`, c.`titre`, c.`type`, c.`date`, c.`predicateur`,
       COUNT(p.`id`) AS nb_lignes_presence
FROM `Culte` c
LEFT JOIN `Presence` p ON p.`culteId` = c.`id`
GROUP BY c.`id`, c.`titre`, c.`type`, c.`date`, c.`predicateur`
ORDER BY c.`date` DESC
LIMIT 20;

SELECT f.`codeMembre`, f.`nomPrenoms`, p.`present`
FROM `Presence` p
JOIN `Fidele` f ON f.`id` = p.`fideleId`
WHERE p.`culteId` = 1
  AND p.`present` = TRUE;

SELECT
  SUM(CASE WHEN p.`present` = TRUE THEN 1 ELSE 0 END) AS nb_presents,
  COUNT(*) AS nb_enregistrements
FROM `Presence` p
WHERE p.`culteId` = 1;

SELECT c.`id`, c.`titre`, c.`date`, SUM(o.`montant`) AS total_fcfa
FROM `Culte` c
JOIN `Offrande` o ON o.`culteId` = c.`id`
WHERE YEAR(c.`date`) = YEAR(CURRENT_DATE())
  AND MONTH(c.`date`) = MONTH(CURRENT_DATE())
GROUP BY c.`id`, c.`titre`, c.`date`
ORDER BY c.`date`;

SELECT f.`codeMembre`, f.`nomPrenoms`, c.`mois`, c.`annee`, c.`montant`, c.`statut`
FROM `Cotisation` c
JOIN `Fidele` f ON f.`id` = c.`fideleId`
WHERE c.`annee` = YEAR(CURRENT_DATE())
  AND c.`statut` IN ('RETARD', 'EN_ATTENTE')
ORDER BY f.`nomPrenoms`, c.`mois`;

SELECT d.`id`, d.`date`, d.`montant`, d.`objet`,
       f.`nomPrenoms` AS donateur
FROM `Don` d
LEFT JOIN `Fidele` f ON f.`id` = d.`fideleId`
ORDER BY d.`date` DESC
LIMIT 30;

SELECT `categorie`, SUM(`montant`) AS total_fcfa
FROM `DepenseEglise`
WHERE YEAR(`date`) = YEAR(CURRENT_DATE())
  AND MONTH(`date`) = MONTH(CURRENT_DATE())
GROUP BY `categorie`
ORDER BY total_fcfa DESC;

SELECT
  (SELECT COALESCE(SUM(`montant`), 0) FROM `Offrande`) AS total_offrandes_toutes_periodes,
  (SELECT COALESCE(SUM(`montant`), 0) FROM `Don`) AS total_dons,
  (SELECT COALESCE(SUM(`montant`), 0) FROM `DepenseEglise`) AS total_depenses;

SELECT a.`id`, a.`titre`, a.`cible`, a.`createdAt`, u.`email` AS auteur
FROM `Annonce` a
JOIN `User` u ON u.`id` = a.`auteurId`
WHERE a.`dateExpiry` IS NULL OR a.`dateExpiry` >= NOW()
ORDER BY a.`createdAt` DESC;

SELECT `id`, `nom`, `createdAt`
FROM `Zone`
ORDER BY `nom`;

SELECT `id`, `nom`, `adresse`, `contact`, `email`, `logoUrl`, `updatedAt`
FROM `EgliseInfo`;
