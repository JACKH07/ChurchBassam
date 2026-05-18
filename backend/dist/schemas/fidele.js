"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fideleListQuerySchema = exports.fideleUpdateSchema = exports.fideleCreateSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
exports.fideleCreateSchema = zod_1.z.object({
    categorie: zod_1.z.nativeEnum(client_1.CategorieFidele).optional(),
    nomPrenoms: zod_1.z.string().min(1),
    genre: zod_1.z.nativeEnum(client_1.Genre),
    contact: zod_1.z.string().optional().nullable(),
    email: zod_1.z
        .union([zod_1.z.string().email(), zod_1.z.literal("")])
        .optional()
        .nullable()
        .transform((v) => (v === "" ? null : v)),
    dateNaissance: zod_1.z.coerce.date().optional().nullable(),
    statutFamilialEnfant: zod_1.z.nativeEnum(client_1.StatutFamilialEnfant).optional().nullable(),
    orphelinDetail: zod_1.z.string().optional().nullable(),
    classeEcoleDimanche: zod_1.z.string().optional().nullable(),
    responsableClasse: zod_1.z.string().optional().nullable(),
    parentNomTuteur: zod_1.z.string().optional().nullable(),
    parentContact: zod_1.z.string().optional().nullable(),
    parentAdresse: zod_1.z.string().optional().nullable(),
    lieuNaissance: zod_1.z.string().optional().nullable(),
    profession: zod_1.z.string().optional().nullable(),
    statutProfessionnel: zod_1.z.string().optional().nullable(),
    domaineActivite: zod_1.z.string().optional().nullable(),
    statutMatrimonial: zod_1.z.string().optional().nullable(),
    famille: zod_1.z.string().optional().nullable(),
    estBaptise: zod_1.z.boolean().optional(),
    anneeBapteme: zod_1.z.number().int().optional().nullable(),
    activiteReligieuse1: zod_1.z.string().optional().nullable(),
    activiteReligieuse2: zod_1.z.string().optional().nullable(),
    ancienneCommunaute: zod_1.z.string().optional().nullable(),
    ancienneteCma: zod_1.z.number().int().optional().nullable(),
    numeroCarte: zod_1.z.string().optional().nullable(),
    lieuResidence: zod_1.z.string().optional().nullable(),
    zone: zod_1.z.string().optional().nullable(),
    photoUrl: zod_1.z.string().optional().nullable(),
    adresseComplete: zod_1.z.string().optional().nullable(),
    niveauEtudes: zod_1.z.string().optional().nullable(),
    groupeCellule: zod_1.z.string().optional().nullable(),
    responsabilite: zod_1.z.string().optional().nullable(),
    dateAdhesion: zod_1.z.coerce.date().optional().nullable(),
    estActif: zod_1.z.boolean().optional(),
    notes: zod_1.z.string().optional().nullable(),
    codeMembre: zod_1.z.string().optional(),
});
exports.fideleUpdateSchema = exports.fideleCreateSchema.partial();
exports.fideleListQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().min(1).default(1),
    limit: zod_1.z.coerce.number().int().min(1).max(100).default(20),
    search: zod_1.z.string().optional(),
    categorie: zod_1.z.nativeEnum(client_1.CategorieFidele).optional(),
    classeEcoleDimanche: zod_1.z.string().optional(),
    zone: zod_1.z.string().optional(),
    genre: zod_1.z.nativeEnum(client_1.Genre).optional(),
    statutMatrimonial: zod_1.z.string().optional(),
    estBaptise: zod_1.z
        .enum(["true", "false"])
        .optional()
        .transform((v) => (v === "true" ? true : v === "false" ? false : undefined)),
    departementId: zod_1.z.coerce.number().int().optional(),
    estActif: zod_1.z
        .enum(["true", "false"])
        .optional()
        .transform((v) => (v === "true" ? true : v === "false" ? false : undefined)),
});
