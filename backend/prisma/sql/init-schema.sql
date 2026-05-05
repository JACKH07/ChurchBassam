-- Schéma complet (Prisma). À exécuter une fois avant les requêtes d'exemple.
-- Alternative : cd backend && npx prisma db push

CREATE DATABASE IF NOT EXISTS `churchbassam`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `churchbassam`;

-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `role` ENUM('SUPER_ADMIN', 'PASTEUR', 'ANCIEN', 'SECRETAIRE', 'TRESORIER', 'RESPONSABLE', 'MEMBRE') NOT NULL DEFAULT 'MEMBRE',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Zone` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nom` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Zone_nom_key`(`nom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EgliseInfo` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nom` VARCHAR(191) NOT NULL DEFAULT 'CMA Grand-Bassam',
    `adresse` VARCHAR(191) NULL,
    `logoUrl` VARCHAR(191) NULL,
    `contact` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Fidele` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codeMembre` VARCHAR(191) NOT NULL,
    `nomPrenoms` VARCHAR(191) NOT NULL,
    `genre` ENUM('M', 'F') NOT NULL,
    `contact` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `dateNaissance` DATETIME(3) NULL,
    `lieuNaissance` VARCHAR(191) NULL,
    `profession` VARCHAR(191) NULL,
    `statutProfessionnel` VARCHAR(191) NULL,
    `domaineActivite` VARCHAR(191) NULL,
    `statutMatrimonial` VARCHAR(191) NULL,
    `estBaptise` BOOLEAN NOT NULL DEFAULT false,
    `anneeBapteme` INTEGER NULL,
    `activiteReligieuse1` VARCHAR(191) NULL,
    `activiteReligieuse2` VARCHAR(191) NULL,
    `ancienneCommunaute` VARCHAR(191) NULL,
    `ancienneteCma` INTEGER NULL,
    `numeroCarte` VARCHAR(191) NULL,
    `lieuResidence` VARCHAR(191) NULL,
    `zone` VARCHAR(191) NULL,
    `photoUrl` VARCHAR(191) NULL,
    `adresseComplete` VARCHAR(191) NULL,
    `niveauEtudes` VARCHAR(191) NULL,
    `groupeCellule` VARCHAR(191) NULL,
    `responsabilite` VARCHAR(191) NULL,
    `dateAdhesion` DATETIME(3) NULL,
    `estActif` BOOLEAN NOT NULL DEFAULT true,
    `notes` VARCHAR(191) NULL,
    `userId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Fidele_codeMembre_key`(`codeMembre`),
    UNIQUE INDEX `Fidele_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Departement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nom` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `type` ENUM('CULTE_LOUANGE', 'JEUNESSE', 'FEMMES', 'HOMMES', 'INTERCESSION', 'EVANGELISATION', 'ENTRETIEN', 'ENSEIGNEMENT', 'DIACONIE', 'ADMINISTRATION', 'COMMUNICATION') NOT NULL,
    `responsableId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Departement_nom_key`(`nom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FideleOnDepartement` (
    `fideleId` INTEGER NOT NULL,
    `departementId` INTEGER NOT NULL,
    `role` VARCHAR(191) NULL,
    `dateAdhesion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`fideleId`, `departementId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Culte` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titre` VARCHAR(191) NOT NULL,
    `type` ENUM('CULTE_DIMANCHE', 'CULTE_SEMAINE', 'CULTE_PRIERE', 'CONVENTION', 'RETRAITE', 'EVANGELISATION', 'FUNERAILLE', 'MARIAGE', 'BAPTEME', 'AUTRE') NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `lieu` VARCHAR(191) NOT NULL DEFAULT 'Temple CMA Grand-Bassam',
    `predicateur` VARCHAR(191) NULL,
    `theme` VARCHAR(191) NULL,
    `observations` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Presence` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `fideleId` INTEGER NOT NULL,
    `culteId` INTEGER NOT NULL,
    `present` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Presence_fideleId_culteId_key`(`fideleId`, `culteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Offrande` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `culteId` INTEGER NOT NULL,
    `montant` DOUBLE NOT NULL,
    `type` ENUM('ORDINAIRE', 'DEDICACE', 'PROJET', 'MISSION', 'SPECIAL') NOT NULL,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cotisation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `fideleId` INTEGER NOT NULL,
    `montant` DOUBLE NOT NULL,
    `mois` INTEGER NOT NULL,
    `annee` INTEGER NOT NULL,
    `statut` ENUM('PAYE', 'EN_ATTENTE', 'RETARD') NOT NULL DEFAULT 'EN_ATTENTE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Cotisation_fideleId_mois_annee_key`(`fideleId`, `mois`, `annee`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Don` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `fideleId` INTEGER NULL,
    `montant` DOUBLE NOT NULL,
    `objet` VARCHAR(191) NULL,
    `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DepenseEglise` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `libelle` VARCHAR(191) NOT NULL,
    `montant` DOUBLE NOT NULL,
    `categorie` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `justificatif` VARCHAR(191) NULL,
    `approuvePar` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Activite` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titre` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `type` VARCHAR(191) NOT NULL,
    `dateDebut` DATETIME(3) NOT NULL,
    `dateFin` DATETIME(3) NULL,
    `lieu` VARCHAR(191) NULL,
    `responsableId` INTEGER NULL,
    `departementId` INTEGER NULL,
    `statut` ENUM('PLANIFIE', 'EN_COURS', 'TERMINE', 'ANNULE') NOT NULL DEFAULT 'PLANIFIE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Annonce` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titre` VARCHAR(191) NOT NULL,
    `contenu` VARCHAR(191) NOT NULL,
    `auteurId` INTEGER NOT NULL,
    `cible` VARCHAR(191) NOT NULL DEFAULT 'TOUS',
    `dateExpiry` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Rapport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titre` VARCHAR(191) NOT NULL,
    `type` ENUM('MENSUEL', 'TRIMESTRIEL', 'ANNUEL', 'PRESENCES', 'FINANCES', 'MEMBRES') NOT NULL,
    `periode` VARCHAR(191) NOT NULL,
    `contenu` JSON NOT NULL,
    `genereParId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Fidele` ADD CONSTRAINT `Fidele_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Departement` ADD CONSTRAINT `Departement_responsableId_fkey` FOREIGN KEY (`responsableId`) REFERENCES `Fidele`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FideleOnDepartement` ADD CONSTRAINT `FideleOnDepartement_fideleId_fkey` FOREIGN KEY (`fideleId`) REFERENCES `Fidele`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FideleOnDepartement` ADD CONSTRAINT `FideleOnDepartement_departementId_fkey` FOREIGN KEY (`departementId`) REFERENCES `Departement`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Presence` ADD CONSTRAINT `Presence_fideleId_fkey` FOREIGN KEY (`fideleId`) REFERENCES `Fidele`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Presence` ADD CONSTRAINT `Presence_culteId_fkey` FOREIGN KEY (`culteId`) REFERENCES `Culte`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Offrande` ADD CONSTRAINT `Offrande_culteId_fkey` FOREIGN KEY (`culteId`) REFERENCES `Culte`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cotisation` ADD CONSTRAINT `Cotisation_fideleId_fkey` FOREIGN KEY (`fideleId`) REFERENCES `Fidele`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Don` ADD CONSTRAINT `Don_fideleId_fkey` FOREIGN KEY (`fideleId`) REFERENCES `Fidele`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Activite` ADD CONSTRAINT `Activite_departementId_fkey` FOREIGN KEY (`departementId`) REFERENCES `Departement`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Annonce` ADD CONSTRAINT `Annonce_auteurId_fkey` FOREIGN KEY (`auteurId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Rapport` ADD CONSTRAINT `Rapport_genereParId_fkey` FOREIGN KEY (`genereParId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
