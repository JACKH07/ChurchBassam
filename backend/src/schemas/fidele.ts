import { z } from "zod";
import { CategorieFidele, Genre, StatutFamilialEnfant } from "@prisma/client";

export const fideleCreateSchema = z.object({
  categorie: z.nativeEnum(CategorieFidele).optional(),
  nomPrenoms: z.string().min(1),
  genre: z.nativeEnum(Genre),
  contact: z.string().optional().nullable(),
  email: z
    .union([z.string().email(), z.literal("")])
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
  dateNaissance: z.coerce.date().optional().nullable(),
  statutFamilialEnfant: z.nativeEnum(StatutFamilialEnfant).optional().nullable(),
  orphelinDetail: z.string().optional().nullable(),
  classeEcoleDimanche: z.string().optional().nullable(),
  responsableClasse: z.string().optional().nullable(),
  parentNomTuteur: z.string().optional().nullable(),
  parentContact: z.string().optional().nullable(),
  parentAdresse: z.string().optional().nullable(),
  lieuNaissance: z.string().optional().nullable(),
  profession: z.string().optional().nullable(),
  statutProfessionnel: z.string().optional().nullable(),
  domaineActivite: z.string().optional().nullable(),
  statutMatrimonial: z.string().optional().nullable(),
  famille: z.string().optional().nullable(),
  familleNucleaireNom: z.string().trim().max(191).optional().nullable(),
  estBaptise: z.boolean().optional(),
  anneeBapteme: z.number().int().optional().nullable(),
  activiteReligieuse1: z.string().optional().nullable(),
  activiteReligieuse2: z.string().optional().nullable(),
  ancienneCommunaute: z.string().optional().nullable(),
  ancienneteCma: z.number().int().optional().nullable(),
  numeroCarte: z.string().optional().nullable(),
  lieuResidence: z.string().optional().nullable(),
  zone: z.string().optional().nullable(),
  // Seuls les fichiers déposés via l'API (/uploads/...) sont acceptés.
  photoUrl: z
    .string()
    .regex(/^\/uploads\/[\w.-]+$/, "Chemin de photo invalide")
    .optional()
    .nullable(),
  adresseComplete: z.string().optional().nullable(),
  niveauEtudes: z.string().optional().nullable(),
  groupeCellule: z.string().optional().nullable(),
  responsabilite: z.string().optional().nullable(),
  dateAdhesion: z.coerce.date().optional().nullable(),
  estActif: z.boolean().optional(),
  notes: z.string().optional().nullable(),
  codeMembre: z.string().optional(),
  /** Rattachement automatique au département (responsable de département). */
  departementId: z.number().int().positive().optional(),
});

/** Champs autorisés pour l’inscription publique (/inscription). */
export const fideleInscriptionSchema = fideleCreateSchema.omit({
  codeMembre: true,
  estActif: true,
  notes: true,
  departementId: true,
  photoUrl: true,
});

/** Vérification publique « déjà inscrit ? » (QR / page rejoindre). */
export const fideleInscriptionVerifierQuerySchema = z.object({
  nom: z
    .string()
    .trim()
    .min(2, "Saisissez au moins 2 caractères")
    .max(120)
    .transform((v) => v.replace(/\s+/g, " ")),
});

export const fideleUpdateSchema = fideleCreateSchema.partial();

export const fideleListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  categorie: z.nativeEnum(CategorieFidele).optional(),
  classeEcoleDimanche: z.string().optional(),
  zone: z.string().optional(),
  genre: z.nativeEnum(Genre).optional(),
  statutMatrimonial: z.string().optional(),
  estBaptise: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === "true" ? true : v === "false" ? false : undefined)),
  departementId: z.coerce.number().int().optional(),
  estActif: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === "true" ? true : v === "false" ? false : undefined)),
});
