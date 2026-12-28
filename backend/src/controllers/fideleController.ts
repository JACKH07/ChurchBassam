import { NextFunction, Request, Response } from "express";
import * as XLSX from "xlsx";
import { z } from "zod";
import { prisma } from "../prisma";
import { dateFR, envoyerPdf, parseFormatExport } from "../services/exportFichiers";
import { signInscriptionPhotoToken, verifyInscriptionPhotoToken } from "../utils/authTokens";
import { Prisma } from "@prisma/client";
import {
  ENTETES_IMPORT_FIDELES,
  parseWorkbookRows,
  upsertFidelesFromRows,
} from "../services/excelFidele";
import {
  fideleCreateSchema,
  fideleInscriptionSchema,
  fideleInscriptionVerifierQuerySchema,
  fideleListQuerySchema,
  fideleUpdateSchema,
} from "../schemas/fidele";
import { mergeFideleWhere, fideleWhereCommunaute, zoneInValuesForAuth, fideleWhereOfficialZone } from "../utils/communauteScope";
import {
  assertResponsableOwnsDepartement,
  departementIdsForResponsable,
  fideleInResponsableScope,
  mergeFideleWhereWithDepartement,
} from "../utils/departementScope";
import { queryFamillesStats } from "../utils/familleStats";
import {
  COMMUNAUTES_ZONES,
  normalizeCommunauteZone,
  type CommunauteZone,
} from "../constants/communautes";
import { Role } from "@prisma/client";

const STATS_CACHE_TTL_MS = 30_000;
let fideleStatsCache: { key: string; at: number; payload: unknown } | null = null;

function fideleStatsCacheKey(auth: { role: Role; communauteZone?: string | null }): string {
  if (auth.role === Role.SECRETAIRE && auth.communauteZone?.trim()) {
    return `z:${auth.communauteZone.trim()}`;
  }
  return "all";
}

export function invalidateFideleStatsCache() {
  fideleStatsCache = null;
}

async function nextCodeMembre(): Promise<string> {
  const year = new Date().getFullYear();
  let seq = (await prisma.fidele.count()) + 1;
  // Evite les collisions si des codes ont été importés/supprimés
  // et que le compteur simple count()+1 retombe sur un code existant.
  while (true) {
    const candidate = `CMA-GB-${year}-${String(seq).padStart(5, "0")}`;
    const exists = await prisma.fidele.findUnique({
      where: { codeMembre: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    seq += 1;
  }
}

type FideleCreateBody = Omit<z.infer<typeof fideleCreateSchema>, "codeMembre">;

function buildFideleCreateData(
  rest: FideleCreateBody,
  codeMembre: string,
  options?: { zoneImposee?: string; estActif?: boolean }
): Prisma.FideleCreateInput {
  return {
    codeMembre,
    categorie: rest.categorie ?? "ADULTE",
    nomPrenoms: rest.nomPrenoms,
    genre: rest.genre,
    contact: rest.contact ?? undefined,
    email: rest.email ?? undefined,
    dateNaissance: rest.dateNaissance ?? undefined,
    statutFamilialEnfant: rest.statutFamilialEnfant ?? undefined,
    orphelinDetail: rest.orphelinDetail ?? undefined,
    classeEcoleDimanche: rest.classeEcoleDimanche ?? undefined,
    responsableClasse: rest.responsableClasse ?? undefined,
    parentNomTuteur: rest.parentNomTuteur ?? undefined,
    parentContact: rest.parentContact ?? undefined,
    parentAdresse: rest.parentAdresse ?? undefined,
    lieuNaissance: rest.lieuNaissance ?? undefined,
    profession: rest.profession ?? undefined,
    statutProfessionnel: rest.statutProfessionnel ?? undefined,
    domaineActivite: rest.domaineActivite ?? undefined,
    statutMatrimonial: rest.statutMatrimonial ?? undefined,
    famille: rest.famille ?? undefined,
    familleNucleaireNom:
      rest.famille === "Famille nucléaire"
        ? (rest.familleNucleaireNom?.trim() || null)
        : null,
    estBaptise: rest.estBaptise ?? false,
    anneeBapteme: rest.anneeBapteme ?? undefined,
    activiteReligieuse1: rest.activiteReligieuse1 ?? undefined,
    activiteReligieuse2: rest.activiteReligieuse2 ?? undefined,
    ancienneCommunaute: rest.ancienneCommunaute ?? undefined,
    ancienneteCma: rest.ancienneteCma ?? undefined,
    numeroCarte: rest.numeroCarte ?? undefined,
    lieuResidence: rest.lieuResidence ?? undefined,
    zone: options?.zoneImposee ?? rest.zone ?? undefined,
    photoUrl: rest.photoUrl ?? undefined,
    adresseComplete: rest.adresseComplete ?? undefined,
    niveauEtudes: rest.niveauEtudes ?? undefined,
    groupeCellule: rest.groupeCellule ?? undefined,
    responsabilite: rest.responsabilite ?? undefined,
    dateAdhesion: rest.dateAdhesion ?? undefined,
    estActif: options?.estActif ?? rest.estActif ?? true,
    notes: rest.notes ?? undefined,
  };
}

export async function list(req: Request, res: Response) {
  const q = fideleListQuerySchema.parse(req.query);
  const base: Prisma.FideleWhereInput = {};
  if (q.search) {
    base.OR = [
      { nomPrenoms: { contains: q.search } },
      { codeMembre: { contains: q.search } },
    ];
  }
  if (q.categorie) base.categorie = q.categorie;
  if (q.classeEcoleDimanche) base.classeEcoleDimanche = q.classeEcoleDimanche;
  if (q.zone) base.zone = q.zone;
  if (q.genre) base.genre = q.genre;
  if (q.statutMatrimonial) base.statutMatrimonial = q.statutMatrimonial;
  if (q.estBaptise !== undefined) base.estBaptise = q.estBaptise;
  if (q.estActif !== undefined) base.estActif = q.estActif;
  if (q.departementId) {
    base.departements = { some: { departementId: q.departementId } };
  }

  const whereCommunaute = mergeFideleWhere(base, req.auth!);
  const where = await mergeFideleWhereWithDepartement(whereCommunaute, req.auth!);

  const [total, items] = await Promise.all([
    prisma.fidele.count({ where }),
    prisma.fidele.findMany({
      where,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      orderBy: { nomPrenoms: "asc" },
      // Sélection explicite: évite de lire des colonnes date corrompues
      // (ex: createdAt = 0000-00-00) qui font échouer Prisma.
      select: {
        id: true,
        codeMembre: true,
        categorie: true,
        classeEcoleDimanche: true,
        nomPrenoms: true,
        genre: true,
        zone: true,
        contact: true,
        activiteReligieuse1: true,
        famille: true,
        estActif: true,
        estBaptise: true,
        photoUrl: true,
        cotisationsMoisson: {
          select: {
            montantAttendu: true,
            montantPaye: true,
          },
        },
      },
    }),
  ]);

  const data = items.map(({ cotisationsMoisson, ...rest }) => {
    const montantTotal = cotisationsMoisson.reduce(
      (s, c) => s + Number(c.montantAttendu ?? 0),
      0
    );
    const montantPaye = cotisationsMoisson.reduce(
      (s, c) => s + Number(c.montantPaye ?? 0),
      0
    );
    const resteAPayer = Math.max(0, montantTotal - montantPaye);
    const statut =
      cotisationsMoisson.length === 0
        ? "Aucun engagement"
        : montantTotal > 0 && montantPaye >= montantTotal
          ? "Soldé"
          : montantPaye > 0
            ? "En cours"
            : "Non soldé";

    return {
      ...rest,
      statutMoisson: {
        montantTotal,
        montantPaye,
        resteAPayer,
        statut,
      },
    };
  });

  return res.json({
    data,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

export async function stats(req: Request, res: Response) {
  const cacheKey = fideleStatsCacheKey(req.auth!);
  if (
    fideleStatsCache &&
    fideleStatsCache.key === cacheKey &&
    Date.now() - fideleStatsCache.at < STATS_CACHE_TTL_MS
  ) {
    return res.json(fideleStatsCache.payload);
  }

  const m = (base: Prisma.FideleWhereInput) => mergeFideleWhere(base, req.auth!);

  const zoneInValues = zoneInValuesForAuth(req.auth!);
  const byGenre =
    zoneInValues && zoneInValues.length > 0
      ? await prisma.$queryRaw<
          { genre: "M" | "F"; count: bigint }[]
        >`
          SELECT genre, COUNT(*) AS count
          FROM Fidele
          WHERE genre IN ('M', 'F') AND zone IN (${Prisma.join(zoneInValues)})
          GROUP BY genre
        `
      : await prisma.$queryRaw<
          { genre: "M" | "F"; count: bigint }[]
        >`
          SELECT genre, COUNT(*) AS count
          FROM Fidele
          WHERE genre IN ('M', 'F')
          GROUP BY genre
        `;

  const [
    totalMembres,
    totalActifs,
    totalEnfants,
    totalAdultes,
    totalOrphelins,
    byClasseEcoleDimanche,
    zones,
    statutsMat,
    bapt,
    activites1,
    professions,
  ] = await Promise.all([
    prisma.fidele.count({ where: m({}) }),
    prisma.fidele.count({ where: m({ estActif: true }) }),
    prisma.fidele.count({ where: m({ categorie: "ECOLE_DIMANCHE" }) }),
    prisma.fidele.count({ where: m({ categorie: "ADULTE" }) }),
    prisma.fidele.count({
      where: m({ categorie: "ECOLE_DIMANCHE", statutFamilialEnfant: "ORPHELIN" }),
    }),
    prisma.fidele.groupBy({
      by: ["classeEcoleDimanche"],
      _count: { _all: true },
      where: m({ categorie: "ECOLE_DIMANCHE", classeEcoleDimanche: { not: null } }),
    }),
    zoneInValues
      ? Promise.resolve([])
      : Promise.all(
          COMMUNAUTES_ZONES.map(async (official) => ({
            zone: official,
            _count: {
              _all: await prisma.fidele.count({ where: fideleWhereOfficialZone(official) }),
            },
          }))
        ),
    prisma.fidele.groupBy({
      by: ["statutMatrimonial"],
      _count: { _all: true },
      where: m({ statutMatrimonial: { not: null } }),
    }),
    prisma.fidele.groupBy({ by: ["estBaptise"], _count: { _all: true }, where: m({}) }),
    prisma.fidele.groupBy({
      by: ["activiteReligieuse1"],
      _count: { _all: true },
      where: m({
        activiteReligieuse1: { not: null, notIn: ["/", ""] },
      }),
    }),
    prisma.fidele.groupBy({
      by: ["profession"],
      _count: { _all: true },
      where: m({ profession: { not: null } }),
    }),
  ]);

  const zonePourFamilles =
    zoneInValues && req.auth?.communauteZone
      ? normalizeCommunauteZone(req.auth.communauteZone) ?? undefined
      : undefined;
  const byFamille = await queryFamillesStats(zonePourFamilles as CommunauteZone | undefined);

  const topActivites = [...activites1]
    .filter(
      (a) =>
        a.activiteReligieuse1 &&
        String(a.activiteReligieuse1).trim() &&
        String(a.activiteReligieuse1).trim() !== "/"
    )
    .sort((a, b) => (b._count._all ?? 0) - (a._count._all ?? 0))
    .slice(0, 10);

  const topProfessions = [...professions]
    .filter((p) => p.profession && String(p.profession).trim())
    .sort((a, b) => (b._count._all ?? 0) - (a._count._all ?? 0))
    .slice(0, 10);

  const payload = {
    totalMembres,
    totalActifs,
    totalEnfants,
    totalAdultes,
    totalOrphelins,
    byGenre: byGenre.map((g) => ({ genre: g.genre, count: Number(g.count) })),
    byClasseEcoleDimanche: byClasseEcoleDimanche.map((c) => ({
      classe: c.classeEcoleDimanche,
      count: c._count._all,
    })),
    byZone:
      zoneInValues && req.auth?.communauteZone
        ? [
            {
              zone:
                normalizeCommunauteZone(req.auth.communauteZone) ??
                req.auth.communauteZone.trim(),
              count: totalMembres,
            },
          ]
        : zones.map((z) => ({ zone: z.zone, count: z._count._all })),
    byStatutMatrimonial: statutsMat.map((s) => ({
      statut: s.statutMatrimonial,
      count: s._count._all,
    })),
    byFamille,
    baptemes: bapt.map((b) => ({
      estBaptise: b.estBaptise,
      count: b._count._all,
    })),
    topActivitesReligieuses: topActivites.map((a) => ({
      activite: a.activiteReligieuse1,
      count: a._count._all,
    })),
    topProfessions: topProfessions.map((p) => ({
      profession: p.profession,
      count: p._count._all,
    })),
  };
  fideleStatsCache = { key: cacheKey, at: Date.now(), payload };
  return res.json(payload);
}

export async function getById(req: Request, res: Response) {
  const id = Number(req.params.id);
  // select explicite : évite createdAt/updatedAt (souvent corrompus en import SQL)
  // sur Fidele, Presence, Culte, Cotisation — ce qui bloquait le chargement fiche / édition.
  const f = await prisma.fidele.findUnique({
    where: { id },
    select: {
      id: true,
      codeMembre: true,
      categorie: true,
      nomPrenoms: true,
      genre: true,
      contact: true,
      email: true,
      dateNaissance: true,
      statutFamilialEnfant: true,
      orphelinDetail: true,
      classeEcoleDimanche: true,
      responsableClasse: true,
      parentNomTuteur: true,
      parentContact: true,
      parentAdresse: true,
      lieuNaissance: true,
      profession: true,
      statutProfessionnel: true,
      domaineActivite: true,
      statutMatrimonial: true,
      famille: true,
      familleNucleaireNom: true,
      estBaptise: true,
      anneeBapteme: true,
      activiteReligieuse1: true,
      activiteReligieuse2: true,
      ancienneCommunaute: true,
      ancienneteCma: true,
      numeroCarte: true,
      lieuResidence: true,
      zone: true,
      photoUrl: true,
      adresseComplete: true,
      niveauEtudes: true,
      groupeCellule: true,
      responsabilite: true,
      dateAdhesion: true,
      estActif: true,
      notes: true,
      userId: true,
      user: { select: { id: true, email: true, role: true } },
      departements: {
        select: {
          role: true,
          departement: { select: { nom: true, type: true } },
        },
      },
      presences: {
        take: 50,
        orderBy: { id: "desc" },
        select: {
          id: true,
          present: true,
          culte: { select: { id: true, titre: true, date: true } },
        },
      },
      cotisations: {
        orderBy: [{ annee: "desc" }, { mois: "desc" }],
        take: 24,
        select: {
          id: true,
          mois: true,
          annee: true,
          montant: true,
          statut: true,
        },
      },
      cotisationsMoisson: {
        orderBy: { createdAt: "desc" },
        take: 24,
        select: {
          id: true,
          montantAttendu: true,
          montantPaye: true,
          statut: true,
          datePaiement: true,
          notes: true,
          campagne: { select: { id: true, titre: true, annee: true } },
        },
      },
      dons: {
        orderBy: { date: "desc" },
        take: 50,
        select: { id: true, montant: true, objet: true, date: true },
      },
    },
  });
  if (!f) return res.status(404).json({ message: "Fidèle introuvable" });
  const zoneValues = zoneInValuesForAuth(req.auth!);
  if (zoneValues && !zoneValues.includes((f.zone ?? "").trim())) {
    return res.status(403).json({ message: "Accès refusé pour ce fidèle" });
  }
  if (!(await fideleInResponsableScope(req.auth!, id))) {
    return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre département" });
  }

  const moissonMontantTotal = f.cotisationsMoisson.reduce(
    (sum, c) => sum + c.montantAttendu,
    0
  );
  const moissonMontantPaye = f.cotisationsMoisson.reduce(
    (sum, c) => sum + c.montantPaye,
    0
  );
  const moissonResteAPayer = Math.max(0, moissonMontantTotal - moissonMontantPaye);
  const moissonStatut =
    f.cotisationsMoisson.length === 0
      ? "Aucun engagement"
      : moissonMontantTotal > 0 && moissonMontantPaye >= moissonMontantTotal
        ? "Soldé"
        : moissonMontantPaye > 0
          ? "En cours"
          : "Non soldé";

  return res.json({
    ...f,
    statutMoisson: {
      montantTotal: moissonMontantTotal,
      montantPaye: moissonMontantPaye,
      resteAPayer: moissonResteAPayer,
      statut: moissonStatut,
    },
  });
}

export async function create(req: Request, res: Response) {
  const body = fideleCreateSchema.parse(req.body);
  const codeMembre = body.codeMembre || (await nextCodeMembre());
  const { codeMembre: _c, departementId: bodyDeptId, ...rest } = body;
  const scope = fideleWhereCommunaute(req.auth!);
  const zoneImposee =
    Object.keys(scope).length > 0 && typeof scope.zone === "string"
      ? scope.zone
      : zoneInValuesForAuth(req.auth!)?.[0];

  let departementId = bodyDeptId;
  if (req.auth!.role === Role.RESPONSABLE) {
    const ids = await departementIdsForResponsable(req.auth!.userId);
    if (ids.length === 0) {
      return res.status(403).json({
        message:
          "Aucun département ne vous est confié. Demandez au super admin de vous nommer responsable.",
      });
    }
    if (departementId != null && !ids.includes(departementId)) {
      return res.status(403).json({ message: "Département hors de votre périmètre" });
    }
    departementId = departementId ?? ids[0];
  } else if (departementId != null) {
    const ok = await assertResponsableOwnsDepartement(req.auth!, departementId);
    if (!ok) {
      return res.status(403).json({ message: "Département hors de votre périmètre" });
    }
  }

  const f = await prisma.fidele.create({
    data: buildFideleCreateData(rest, codeMembre, { zoneImposee }),
  });

  if (departementId) {
    await prisma.fideleOnDepartement.upsert({
      where: {
        fideleId_departementId: { fideleId: f.id, departementId },
      },
      create: { fideleId: f.id, departementId, role: "Membre" },
      update: {},
    });
  }

  invalidateFideleStatsCache();
  return res.status(201).json(f);
}

/**
 * Vérification publique par nom : le fidèle scanne le QR, saisit son nom,
 * et sait s’il est déjà inscrit avant d’ouvrir le formulaire.
 */
export async function verifyInscription(req: Request, res: Response) {
  const { nom } = fideleInscriptionVerifierQuerySchema.parse(req.query);
  const matches = await prisma.fidele.findMany({
    where: {
      estActif: true,
      nomPrenoms: { contains: nom },
    },
    select: {
      nomPrenoms: true,
      codeMembre: true,
      zone: true,
    },
    orderBy: { nomPrenoms: "asc" },
    take: 8,
  });

  const exact = matches.filter(
    (m) => m.nomPrenoms.trim().toLowerCase() === nom.toLowerCase()
  );
  const results = exact.length > 0 ? exact : matches;

  return res.json({
    existe: results.length > 0,
    recherche: nom,
    resultats: results.map((m) => ({
      nomPrenoms: m.nomPrenoms,
      codeMembre: m.codeMembre,
      zone: m.zone,
    })),
  });
}

/** Inscription publique sans authentification (formulaire /inscription). */
export async function createInscription(req: Request, res: Response) {
  const body = fideleInscriptionSchema.parse(req.body);
  let zone = body.zone ?? undefined;
  if (zone) {
    const official = normalizeCommunauteZone(zone);
    if (!official) {
      return res.status(400).json({
        message: "Communauté invalide. Choisissez GRAND BASSAM, YAOU ou MODESTE.",
      });
    }
    zone = official;
  }
  const codeMembre = await nextCodeMembre();
  const f = await prisma.fidele.create({
    data: buildFideleCreateData({ ...body, zone: zone ?? null }, codeMembre, {
      estActif: true,
    }),
  });
  invalidateFideleStatsCache();
  return res.status(201).json({
    id: f.id,
    codeMembre: f.codeMembre,
    nomPrenoms: f.nomPrenoms,
    /** Jeton à usage unique (30 min) pour envoyer la photo de cette fiche. */
    photoToken: signInscriptionPhotoToken(f.id),
    message: "Inscription enregistrée avec succès.",
  });
}

export async function update(req: Request, res: Response) {
  const id = Number(req.params.id);
  const body = fideleUpdateSchema.parse(req.body);
  const zoneValues = zoneInValuesForAuth(req.auth!);
  if (zoneValues) {
    const allowed = await prisma.fidele.findFirst({
      where: { id, zone: { in: zoneValues } },
      select: { id: true },
    });
    if (!allowed) {
      return res.status(403).json({ message: "Accès refusé pour ce fidèle" });
    }
    if (body.zone !== undefined && !zoneValues.includes(String(body.zone))) {
      return res
        .status(400)
        .json({ message: "La zone doit rester celle de votre communauté" });
    }
  }
  if (!(await fideleInResponsableScope(req.auth!, id))) {
    return res.status(403).json({ message: "Ce fidèle n’appartient pas à votre département" });
  }
  // Ne pas propager departementId sur update fiche
  const { departementId: _d, ...restBody } = body as typeof body & {
    departementId?: number;
  };
  void _d;
  try {
    const data: Prisma.FideleUpdateInput = {};
    if (restBody.nomPrenoms !== undefined) data.nomPrenoms = restBody.nomPrenoms;
    if (restBody.categorie !== undefined) data.categorie = restBody.categorie;
    if (restBody.genre !== undefined) data.genre = restBody.genre;
    if (restBody.contact !== undefined) data.contact = restBody.contact;
    if (restBody.email !== undefined) data.email = restBody.email;
    if (restBody.dateNaissance !== undefined) data.dateNaissance = restBody.dateNaissance;
    if (restBody.statutFamilialEnfant !== undefined)
      data.statutFamilialEnfant = restBody.statutFamilialEnfant;
    if (body.orphelinDetail !== undefined) data.orphelinDetail = body.orphelinDetail;
    if (body.classeEcoleDimanche !== undefined)
      data.classeEcoleDimanche = body.classeEcoleDimanche;
    if (body.responsableClasse !== undefined) data.responsableClasse = body.responsableClasse;
    if (body.parentNomTuteur !== undefined) data.parentNomTuteur = body.parentNomTuteur;
    if (body.parentContact !== undefined) data.parentContact = body.parentContact;
    if (body.parentAdresse !== undefined) data.parentAdresse = body.parentAdresse;
    if (body.lieuNaissance !== undefined) data.lieuNaissance = body.lieuNaissance;
    if (body.profession !== undefined) data.profession = body.profession;
    if (body.statutProfessionnel !== undefined)
      data.statutProfessionnel = body.statutProfessionnel;
    if (body.domaineActivite !== undefined) data.domaineActivite = body.domaineActivite;
    if (body.statutMatrimonial !== undefined)
      data.statutMatrimonial = body.statutMatrimonial;
    if (body.famille !== undefined) {
      data.famille = body.famille;
      if (body.famille !== "Famille nucléaire") {
        data.familleNucleaireNom = null;
      }
    }
    if (body.familleNucleaireNom !== undefined) {
      data.familleNucleaireNom =
        body.famille === undefined || body.famille === "Famille nucléaire"
          ? body.familleNucleaireNom?.trim() || null
          : null;
    }
    if (body.estBaptise !== undefined) data.estBaptise = body.estBaptise;
    if (body.anneeBapteme !== undefined) data.anneeBapteme = body.anneeBapteme;
    if (body.activiteReligieuse1 !== undefined)
      data.activiteReligieuse1 = body.activiteReligieuse1;
    if (body.activiteReligieuse2 !== undefined)
      data.activiteReligieuse2 = body.activiteReligieuse2;
    if (body.ancienneCommunaute !== undefined)
      data.ancienneCommunaute = body.ancienneCommunaute;
    if (body.ancienneteCma !== undefined) data.ancienneteCma = body.ancienneteCma;
    if (body.numeroCarte !== undefined) data.numeroCarte = body.numeroCarte;
    if (body.lieuResidence !== undefined) data.lieuResidence = body.lieuResidence;
    if (body.zone !== undefined) data.zone = body.zone;
    if (body.photoUrl !== undefined) data.photoUrl = body.photoUrl;
    if (body.adresseComplete !== undefined) data.adresseComplete = body.adresseComplete;
    if (body.niveauEtudes !== undefined) data.niveauEtudes = body.niveauEtudes;
    if (body.groupeCellule !== undefined) data.groupeCellule = body.groupeCellule;
    if (body.responsabilite !== undefined) data.responsabilite = body.responsabilite;
    if (body.dateAdhesion !== undefined) data.dateAdhesion = body.dateAdhesion;
    if (body.estActif !== undefined) data.estActif = body.estActif;
    if (body.notes !== undefined) data.notes = body.notes;
    const f = await prisma.fidele.update({ where: { id }, data });
    invalidateFideleStatsCache();
    return res.json(f);
  } catch {
    return res.status(404).json({ message: "Fidèle introuvable" });
  }
}

export async function remove(req: Request, res: Response) {
  const id = Number(req.params.id);
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0 && typeof scope.zone === "string") {
    const allowed = await prisma.fidele.findFirst({
      where: { id, zone: scope.zone },
      select: { id: true },
    });
    if (!allowed) {
      return res.status(403).json({ message: "Accès refusé pour ce fidèle" });
    }
  }
  try {
    await prisma.fidele.delete({ where: { id } });
    invalidateFideleStatsCache();
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Fidèle introuvable" });
  }
}

export async function importExcel(req: Request, res: Response) {
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0) {
    return res.status(403).json({
      message: "Import Excel réservé au secrétariat principal (sans périmètre communauté)",
    });
  }
  const file = req.file;
  if (!file?.buffer) {
    return res.status(400).json({ message: "Fichier Excel requis" });
  }
  const workbook = XLSX.read(file.buffer, { type: "buffer" });
  const rows = parseWorkbookRows(workbook);
  const year = new Date().getFullYear();
  const result = await upsertFidelesFromRows(prisma, rows, year);
  invalidateFideleStatsCache();
  return res.json({
    message: "Import terminé",
    lignes: rows.length,
    ...result,
  });
}

export async function exportExcel(req: Request, res: Response) {
  const format = parseFormatExport(req.query.format);
  if (!format) return res.status(400).json({ message: "Format invalide (xlsx ou pdf)." });
  const where = mergeFideleWhere({}, req.auth!);
  const fideles = await prisma.fidele.findMany({
    where: Object.keys(where).length ? where : undefined,
    orderBy: [{ zone: "asc" }, { nomPrenoms: "asc" }],
  });
  const nomFichier = `fideles-${new Date().toISOString().slice(0, 10)}`;
  const parZone = new Map<string, number>();
  for (const f of fideles) {
    const z = f.zone || "Non précisée";
    parZone.set(z, (parZone.get(z) ?? 0) + 1);
  }
  const hommes = fideles.filter((f) => f.genre === "M").length;
  const resume = [
    `Total : ${fideles.length} fidèles — Hommes : ${hommes} · Femmes : ${fideles.length - hommes} · Baptisés : ${fideles.filter((f) => f.estBaptise).length}`,
    `Par communauté — ${[...parZone].map(([z, n]) => `${z} : ${n}`).join(" · ")}`,
  ];

  if (format === "pdf") {
    return envoyerPdf(res, {
      titre: "Communauté Missionnaire et Apostolique — Grand-Bassam",
      sousTitre: "Liste des fidèles recensés — document confidentiel",
      resume,
      nomFichier,
      tableaux: [
        {
          nom: "Fidèles",
          colonnes: [
            { titre: "N°", largeur: 24 },
            { titre: "Code membre", largeur: 100 },
            { titre: "Nom et prénoms", largeur: 165 },
            { titre: "Genre", largeur: 34 },
            { titre: "Contact", largeur: 68 },
            { titre: "Né(e) le", largeur: 56 },
            { titre: "Communauté", largeur: 72 },
            { titre: "Baptisé", largeur: 42 },
            { titre: "Activité", largeur: 95 },
            { titre: "Profession", largeur: 84 },
            { titre: "Résidence", largeur: 60 },
          ],
          lignes: fideles.map((f, i) => [
            i + 1,
            f.codeMembre,
            f.nomPrenoms,
            f.genre,
            f.contact,
            dateFR(f.dateNaissance),
            f.zone || "Non précisée",
            f.estBaptise ? "Oui" : "Non",
            f.activiteReligieuse1,
            f.profession,
            f.lieuResidence,
          ]),
        },
      ],
    });
  }

  // Excel : mêmes en-têtes que le modèle d'import, pour pouvoir réimporter le fichier.
  const sheet = XLSX.utils.json_to_sheet(
    fideles.map((f) => ({
      "CODE MEMBRE": f.codeMembre,
      "NOM ET PRENOMS": f.nomPrenoms,
      GENRE: f.genre,
      CONTACT: f.contact ?? "",
      "DATE DE NAISSANCE": dateFR(f.dateNaissance),
      "LIEU DE NAISSANCE": f.lieuNaissance ?? "",
      PROFESSION: f.profession ?? "",
      STATUT: f.statutProfessionnel ?? "",
      "DOMAINE ACTIVITE": f.domaineActivite ?? "",
      "STATUT MATRIMONIAL": f.statutMatrimonial ?? "",
      BAPTISE: f.estBaptise ? "Oui" : "Non",
      "ANNEE DE BAPTÊME": f.anneeBapteme ?? "",
      "ACTIVITE 1 RELIGIEUSE": f.activiteReligieuse1 ?? "",
      "ACTIVITE 2 RELIGIEUSE": f.activiteReligieuse2 ?? "",
      "ANCIENNE COMMUNAUTE": f.ancienneCommunaute ?? "",
      "ANCIENNETE CMA G.B.": f.ancienneteCma ?? "",
      "N° CARTE CMA": f.numeroCarte ?? "",
      "LIEU DE RESIDENCE": f.lieuResidence ?? "",
      ZONE: f.zone ?? "",
      EMAIL: f.email ?? "",
    }))
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Fideles");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Disposition", `attachment; filename="${nomFichier}.xlsx"`);
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  return res.send(Buffer.from(buf));
}

/** Fichier Excel vide (en-têtes + une ligne d'exemple) à remplir puis importer. */
export function modeleImport(_req: Request, res: Response) {
  const exemple: Record<string, string | number> = {
    "NOM ET PRENOMS": "KOUASSI Exemple Jean",
    GENRE: "M",
    CONTACT: "0700000000",
    "DATE DE NAISSANCE": "15/03/1990",
    "LIEU DE NAISSANCE": "Grand-Bassam",
    PROFESSION: "Enseignant",
    BAPTISE: "Oui",
    "ANNEE DE BAPTÊME": 2010,
    "ACTIVITE 1 RELIGIEUSE": "Chorale",
    "LIEU DE RESIDENCE": "Petit Paris",
    ZONE: "GRAND BASSAM",
  };
  const sheet = XLSX.utils.json_to_sheet([exemple], { header: [...ENTETES_IMPORT_FIDELES] });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Fideles");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  res.setHeader("Content-Disposition", 'attachment; filename="modele-import-fideles.xlsx"');
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  return res.send(Buffer.from(buf));
}

export async function anniversaires(req: Request, res: Response) {
  const moisParam = req.query.mois;
  const mois =
    moisParam !== undefined && moisParam !== ""
      ? Number(moisParam)
      : null;
  const moisCourant = new Date().getMonth() + 1;
  const zoneInValues = zoneInValuesForAuth(req.auth!);
  const monthFilter =
    mois !== null && !Number.isNaN(mois)
      ? Prisma.sql`AND MONTH(dateNaissance) = ${mois}`
      : Prisma.sql`AND MONTH(dateNaissance) <= ${moisCourant}`;

  const zoneFilter =
    zoneInValues && zoneInValues.length > 0
      ? Prisma.sql`AND zone IN (${Prisma.join(zoneInValues)})`
      : Prisma.empty;

  const rows = await prisma.$queryRaw<
    {
      id: number;
      codeMembre: string;
      nomPrenoms: string;
      dateNaissance: Date;
      photoUrl: string | null;
      genre: "M" | "F";
    }[]
  >`
    SELECT id, codeMembre, nomPrenoms, dateNaissance, photoUrl, genre
    FROM Fidele
    WHERE estActif = true
      AND dateNaissance IS NOT NULL
      ${monthFilter}
      ${zoneFilter}
    ORDER BY MONTH(dateNaissance) DESC, DAY(dateNaissance) ASC
  `;
  return res.json(rows);
}

export async function uploadPhoto(req: Request, res: Response) {
  const id = Number(req.params.id);
  const scope = fideleWhereCommunaute(req.auth!);
  if (Object.keys(scope).length > 0 && typeof scope.zone === "string") {
    const allowed = await prisma.fidele.findFirst({
      where: { id, zone: scope.zone },
      select: { id: true },
    });
    if (!allowed) {
      return res.status(403).json({ message: "Accès refusé pour ce fidèle" });
    }
  }
  const file = req.file;
  if (!file) {
    return res.status(400).json({ message: "Image requise" });
  }
  const url = `/uploads/${file.filename}`;
  await prisma.fidele.update({
    where: { id },
    data: { photoUrl: url },
  });
  return res.json({ id, message: "Photo enregistrée." });
}

/** Photo lors de l’inscription publique (une seule fois, sans photo existante). */
/**
 * Vérifié AVANT multer : sans jeton valide pour cette fiche, aucun fichier n'est écrit sur disque.
 * Jeton attendu dans l'en-tête X-Inscription-Token.
 */
export function requireInscriptionPhotoToken(req: Request, res: Response, next: NextFunction) {
  const id = Number(req.params.id);
  const token = req.header("x-inscription-token") || "";
  if (!Number.isInteger(id) || id <= 0 || !token || !verifyInscriptionPhotoToken(token, id)) {
    return res.status(403).json({ message: "Lien d’envoi de photo invalide ou expiré." });
  }
  next();
}

export async function uploadInscriptionPhoto(req: Request, res: Response) {
  const id = Number(req.params.id);
  const existing = await prisma.fidele.findUnique({
    where: { id },
    select: { id: true, photoUrl: true },
  });
  if (!existing) {
    return res.status(404).json({ message: "Fidèle introuvable" });
  }
  if (existing.photoUrl) {
    return res.status(400).json({ message: "Une photo est déjà enregistrée pour cette fiche" });
  }
  const file = req.file;
  if (!file) {
    return res.status(400).json({ message: "Image requise" });
  }
  const url = `/uploads/${file.filename}`;
  await prisma.fidele.update({
    where: { id },
    data: { photoUrl: url },
  });
  return res.json({ id, message: "Photo enregistrée." });
}
