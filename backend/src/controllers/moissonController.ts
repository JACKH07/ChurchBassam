import { Request, Response } from "express";
import { Prisma, StatutPaiement } from "@prisma/client";
import * as XLSX from "xlsx";
import PDFDocument from "pdfkit";
import { z } from "zod";
import { prisma } from "../prisma";
import {
  canViewMoissonCotisations,
  canViewMoissonGlobal,
} from "../constants/permissions";

const campagneCreateSchema = z.object({
  annee: z.coerce.number().int().min(2000).max(2100),
  titre: z.string().trim().min(1, "Titre requis").max(191),
  theme: z.string().trim().max(191).optional().nullable(),
  objectifGlobal: z.coerce.number().nonnegative().default(0),
  dateDebut: z.coerce.date().optional().nullable(),
  dateFin: z.coerce.date().optional().nullable(),
  estActive: z.boolean().optional(),
});

const campagneUpdateSchema = campagneCreateSchema.partial();

const cotisationCreateSchema = z.object({
  campagneId: z.coerce.number().int().positive(),
  typeContributeur: z.enum(["MEMBRE", "FAMILLE"]).default("MEMBRE"),
  fideleId: z.coerce.number().int().positive().optional().nullable(),
  famille: z.string().trim().max(191).optional().nullable(),
  familleNucleaireNom: z.string().trim().max(191).optional().nullable(),
  montantAttendu: z.coerce.number().nonnegative().default(0),
  montantPaye: z.coerce.number().nonnegative().default(0),
  statut: z.nativeEnum(StatutPaiement).optional(),
  datePaiement: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const cotisationUpdateSchema = cotisationCreateSchema
  .omit({ campagneId: true })
  .partial();

const versementFideleSchema = z.object({
  campagneId: z.coerce.number().int().positive(),
  fideleId: z.coerce.number().int().positive(),
  montantAttendu: z.coerce.number().nonnegative().optional(),
  montantVerse: z.coerce.number().nonnegative(),
  mode: z.enum(["AJOUT", "REMPLACER"]).default("AJOUT"),
  notes: z.string().trim().max(500).optional().nullable(),
});

const participantCreateSchema = z.object({
  campagneId: z.coerce.number().int().positive().optional().nullable(),
  nom: z.string().trim().min(1, "Nom requis").max(191),
  prenom: z.string().trim().min(1, "Prénom requis").max(191),
  titre: z.string().trim().min(1, "Titre requis").max(191),
  eglise: z.string().trim().min(1, "Église requise").max(191),
});

function parsePositiveId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function resolveStatut(
  montantAttendu: number,
  montantPaye: number,
  explicit?: StatutPaiement
): StatutPaiement {
  if (explicit) return explicit;
  if (montantPaye > 0 && (montantAttendu <= 0 || montantPaye >= montantAttendu)) {
    return StatutPaiement.PAYE;
  }
  return StatutPaiement.EN_ATTENTE;
}

/** Vue globale de l’espace Moisson (PCO, Pasteur, Secrétaire Général, Super Admin). */
export async function overview(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res
      .status(403)
      .json({ message: "Accès réservé à la vue globale de l’Espace Moisson." });
  }

  const campagnes = await prisma.campagneMoisson.findMany({
    orderBy: [{ estActive: "desc" }, { annee: "desc" }, { id: "desc" }],
  });

  const requestedId = req.query.campagneId
    ? parsePositiveId(String(req.query.campagneId))
    : null;
  const activeCampagne =
    (requestedId ? campagnes.find((c) => c.id === requestedId) : null) ??
    campagnes.find((c) => c.estActive) ??
    campagnes[0] ??
    null;

  if (!activeCampagne) {
    return res.json({
      campagnes: [],
      campagneActive: null,
      kpi: {
        objectifGlobal: 0,
        totalAttendu: 0,
        totalPaye: 0,
        resteAPayer: 0,
        tauxRealisationPct: 0,
        nbCotisations: 0,
        nbPayees: 0,
        nbEnAttente: 0,
        nbMembresContributeurs: 0,
        nbFamillesContributrices: 0,
      },
      parFamille: [],
      parZone: [],
      topMembres: [],
    });
  }

  const cotisations = await prisma.cotisationMoisson.findMany({
    where: { campagneId: activeCampagne.id },
    include: {
      fidele: {
        select: {
          id: true,
          nomPrenoms: true,
          codeMembre: true,
          zone: true,
          famille: true,
          familleNucleaireNom: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  let totalAttendu = 0;
  let totalPaye = 0;
  let nbPayees = 0;
  let nbEnAttente = 0;
  const membresSet = new Set<number>();

  const familleMap = new Map<
    string,
    { famille: string; totalAttendu: number; totalPaye: number; nb: number }
  >();
  const zoneMap = new Map<
    string,
    { zone: string; totalAttendu: number; totalPaye: number; nb: number }
  >();
  const membreMap = new Map<
    number,
    {
      fideleId: number;
      nomPrenoms: string;
      codeMembre: string;
      famille: string | null;
      totalAttendu: number;
      totalPaye: number;
    }
  >();

  for (const c of cotisations) {
    totalAttendu += c.montantAttendu;
    totalPaye += c.montantPaye;
    if (c.statut === StatutPaiement.PAYE) nbPayees += 1;
    else nbEnAttente += 1;

    const rawFamille = c.famille || c.fidele?.famille || "Non renseignée";
    const nucNom = c.familleNucleaireNom || c.fidele?.familleNucleaireNom;
    const familleLabel =
      rawFamille === "Famille nucléaire" && nucNom
        ? `Famille nucléaire — ${nucNom}`
        : rawFamille;

    const fEntry = familleMap.get(familleLabel) ?? {
      famille: familleLabel,
      totalAttendu: 0,
      totalPaye: 0,
      nb: 0,
    };
    fEntry.totalAttendu += c.montantAttendu;
    fEntry.totalPaye += c.montantPaye;
    fEntry.nb += 1;
    familleMap.set(familleLabel, fEntry);

    const zoneLabel = c.fidele?.zone || "Non précisée";
    const zEntry = zoneMap.get(zoneLabel) ?? {
      zone: zoneLabel,
      totalAttendu: 0,
      totalPaye: 0,
      nb: 0,
    };
    zEntry.totalAttendu += c.montantAttendu;
    zEntry.totalPaye += c.montantPaye;
    zEntry.nb += 1;
    zoneMap.set(zoneLabel, zEntry);

    if (c.fidele) {
      membresSet.add(c.fidele.id);
      const mEntry = membreMap.get(c.fidele.id) ?? {
        fideleId: c.fidele.id,
        nomPrenoms: c.fidele.nomPrenoms,
        codeMembre: c.fidele.codeMembre,
        famille: familleLabel,
        totalAttendu: 0,
        totalPaye: 0,
      };
      mEntry.totalAttendu += c.montantAttendu;
      mEntry.totalPaye += c.montantPaye;
      membreMap.set(c.fidele.id, mEntry);
    }
  }

  const objectif = activeCampagne.objectifGlobal;
  const tauxRealisationPct =
    objectif > 0 ? Math.round((totalPaye / objectif) * 1000) / 10 : 0;

  return res.json({
    campagnes,
    campagneActive: activeCampagne,
    kpi: {
      objectifGlobal: objectif,
      totalAttendu,
      totalPaye,
      resteAPayer: Math.max(0, totalAttendu - totalPaye),
      tauxRealisationPct,
      nbCotisations: cotisations.length,
      nbPayees,
      nbEnAttente,
      nbMembresContributeurs: membresSet.size,
      nbFamillesContributrices: familleMap.size,
    },
    parFamille: [...familleMap.values()].sort((a, b) => b.totalPaye - a.totalPaye),
    parZone: [...zoneMap.values()].sort((a, b) => b.totalPaye - a.totalPaye),
    topMembres: [...membreMap.values()]
      .sort((a, b) => b.totalPaye - a.totalPaye)
      .slice(0, 20),
  });
}

/** Liste des campagnes Moisson (accessible vue globale + Trésorier). */
export async function listCampagnes(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Accès refusé à l’Espace Moisson." });
  }
  const items = await prisma.campagneMoisson.findMany({
    orderBy: [{ estActive: "desc" }, { annee: "desc" }, { id: "desc" }],
    include: { _count: { select: { cotisations: true } } },
  });
  return res.json(items);
}

export async function createCampagne(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res
      .status(403)
      .json({ message: "Seuls le PCO, le Pasteur, le Secrétaire Général et le Super Admin peuvent gérer les campagnes." });
  }
  const body = campagneCreateSchema.parse(req.body);
  if (body.estActive) {
    await prisma.campagneMoisson.updateMany({ data: { estActive: false } });
  }
  const c = await prisma.campagneMoisson.create({
    data: {
      annee: body.annee,
      titre: body.titre,
      theme: body.theme ?? null,
      objectifGlobal: body.objectifGlobal,
      dateDebut: body.dateDebut ?? null,
      dateFin: body.dateFin ?? null,
      estActive: body.estActive ?? true,
    },
  });
  return res.status(201).json(c);
}

export async function updateCampagne(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Identifiant de campagne invalide" });
  const body = campagneUpdateSchema.parse(req.body);
  if (body.estActive) {
    await prisma.campagneMoisson.updateMany({
      where: { id: { not: id } },
      data: { estActive: false },
    });
  }
  try {
    const c = await prisma.campagneMoisson.update({ where: { id }, data: body });
    return res.json(c);
  } catch {
    return res.status(404).json({ message: "Campagne Moisson introuvable" });
  }
}

export async function deleteCampagne(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Identifiant de campagne invalide" });
  try {
    await prisma.campagneMoisson.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Campagne Moisson introuvable" });
  }
}

type CotisationFiltres = {
  campagneId: number | null;
  famille: string;
  typeContributeur: "MEMBRE" | "FAMILLE" | "";
  statut: "PAYE" | "EN_ATTENTE" | "RETARD" | "";
  search: string;
};

/** Filtres communs à la liste, au rapport et aux totaux de la Moisson. */
function parseCotisationFiltres(query: Request["query"]): CotisationFiltres {
  const typeRaw = query.typeContributeur ? String(query.typeContributeur).trim() : "";
  const statutRaw = query.statut ? String(query.statut).trim() : "";
  return {
    campagneId: query.campagneId ? parsePositiveId(String(query.campagneId)) : null,
    famille: query.famille ? String(query.famille).trim() : "",
    typeContributeur: typeRaw === "MEMBRE" || typeRaw === "FAMILLE" ? typeRaw : "",
    statut:
      statutRaw === "PAYE" || statutRaw === "EN_ATTENTE" || statutRaw === "RETARD"
        ? statutRaw
        : "",
    search: query.search ? String(query.search).trim() : "",
  };
}

function cotisationWhere(f: CotisationFiltres): Prisma.CotisationMoissonWhereInput {
  return {
    ...(f.campagneId ? { campagneId: f.campagneId } : {}),
    ...(f.famille ? { famille: f.famille } : {}),
    ...(f.typeContributeur ? { typeContributeur: f.typeContributeur } : {}),
    ...(f.statut ? { statut: f.statut } : {}),
    ...(f.search
      ? {
          OR: [
            { famille: { contains: f.search } },
            { familleNucleaireNom: { contains: f.search } },
            { fidele: { nomPrenoms: { contains: f.search } } },
            { fidele: { codeMembre: { contains: f.search } } },
          ],
        }
      : {}),
  };
}

function libelleFamille(famille: string | null, nucleaire: string | null): string {
  if (famille === "Famille nucléaire" && nucleaire) return `Famille nucléaire — ${nucleaire}`;
  return famille || "Non renseignée";
}

function libelleStatut(s: StatutPaiement): string {
  if (s === StatutPaiement.PAYE) return "Payé";
  if (s === StatutPaiement.RETARD) return "En retard";
  return "En attente";
}

function dateFR(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR");
}

type FamilleResume = {
  famille: string;
  totalAttendu: number;
  totalPaye: number;
  resteAPayer: number;
  nb: number;
};

/**
 * Totaux exacts sur TOUTES les cotisations correspondant au filtre (sans limite de lignes).
 * Utilisé par la liste, le tableau de bord et le rapport.
 */
async function calculerResume(where: Prisma.CotisationMoissonWhereInput) {
  const [globaux, lignesFamille, lignesType, nbSoldees, nbEnCours] = await Promise.all([
    prisma.cotisationMoisson.aggregate({
      where,
      _sum: { montantAttendu: true, montantPaye: true },
      _count: { _all: true },
    }),
    prisma.cotisationMoisson.groupBy({
      by: ["famille", "familleNucleaireNom"],
      where,
      _sum: { montantAttendu: true, montantPaye: true },
      _count: { _all: true },
    }),
    prisma.cotisationMoisson.groupBy({
      by: ["typeContributeur"],
      where,
      _sum: { montantAttendu: true, montantPaye: true },
      _count: { _all: true },
    }),
    prisma.cotisationMoisson.count({
      where: { AND: [where, { statut: StatutPaiement.PAYE }] },
    }),
    prisma.cotisationMoisson.count({
      where: {
        AND: [where, { statut: { not: StatutPaiement.PAYE } }, { montantPaye: { gt: 0 } }],
      },
    }),
  ]);

  const totalAttendu = globaux._sum.montantAttendu ?? 0;
  const totalPaye = globaux._sum.montantPaye ?? 0;
  const nbCotisations = globaux._count._all;

  const familleMap = new Map<string, FamilleResume>();
  for (const l of lignesFamille) {
    const famille = libelleFamille(l.famille, l.familleNucleaireNom);
    const e = familleMap.get(famille) ?? {
      famille,
      totalAttendu: 0,
      totalPaye: 0,
      resteAPayer: 0,
      nb: 0,
    };
    e.totalAttendu += l._sum.montantAttendu ?? 0;
    e.totalPaye += l._sum.montantPaye ?? 0;
    e.nb += l._count._all;
    familleMap.set(famille, e);
  }
  const parFamille = [...familleMap.values()]
    .map((e) => ({ ...e, resteAPayer: Math.max(0, e.totalAttendu - e.totalPaye) }))
    .sort((a, b) => b.totalPaye - a.totalPaye);

  const parType = lignesType.map((l) => {
    const attendu = l._sum.montantAttendu ?? 0;
    const paye = l._sum.montantPaye ?? 0;
    return {
      type: l.typeContributeur === "FAMILLE" ? "Famille" : "Membre",
      totalAttendu: attendu,
      totalPaye: paye,
      resteAPayer: Math.max(0, attendu - paye),
      nb: l._count._all,
    };
  });

  return {
    totalAttendu,
    totalPaye,
    resteAPayer: Math.max(0, totalAttendu - totalPaye),
    nbCotisations,
    nbSoldees,
    nbEnCours,
    nbNonSoldees: Math.max(0, nbCotisations - nbSoldees - nbEnCours),
    tauxRecouvrementPct:
      totalAttendu > 0 ? Math.round((totalPaye / totalAttendu) * 1000) / 10 : 0,
    parFamille,
    parType,
  };
}

const RESUME_VIDE = {
  totalAttendu: 0,
  totalPaye: 0,
  resteAPayer: 0,
  nbCotisations: 0,
  nbSoldees: 0,
  nbEnCours: 0,
  nbNonSoldees: 0,
  tauxRecouvrementPct: 0,
  parFamille: [] as FamilleResume[],
  parType: [] as { type: string; totalAttendu: number; totalPaye: number; resteAPayer: number; nb: number }[],
};

async function campagneCible(requestedId: number | null) {
  if (requestedId) {
    const c = await prisma.campagneMoisson.findUnique({ where: { id: requestedId } });
    if (c) return c;
  }
  return prisma.campagneMoisson.findFirst({
    orderBy: [{ estActive: "desc" }, { annee: "desc" }, { id: "desc" }],
  });
}

/** Cotisations Moisson membres & familles (Trésorier + Vue globale). */
export async function listCotisations(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Accès refusé aux cotisations Moisson." });
  }

  const where = cotisationWhere(parseCotisationFiltres(req.query));

  // Le tableau affiche 500 lignes au maximum ; les totaux portent sur toutes les lignes filtrées.
  const [items, resume] = await Promise.all([
    prisma.cotisationMoisson.findMany({
      where,
      include: {
        campagne: { select: { id: true, titre: true, annee: true } },
        fidele: {
          select: {
            id: true,
            nomPrenoms: true,
            codeMembre: true,
            dateNaissance: true,
            famille: true,
            familleNucleaireNom: true,
            zone: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    calculerResume(where),
  ]);

  return res.json({
    data: items.map((c) => ({
      ...c,
      resteAPayer: Math.max(0, c.montantAttendu - c.montantPaye),
    })),
    resume: {
      totalAttendu: resume.totalAttendu,
      totalPaye: resume.totalPaye,
      resteAPayer: resume.resteAPayer,
      nbCotisations: resume.nbCotisations,
    },
    parFamille: resume.parFamille,
    tronque: resume.nbCotisations > items.length,
  });
}

/** Tableau de bord Moisson : totaux, statuts et répartitions (Trésorier + vue globale). */
export async function dashboard(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Accès refusé au tableau de bord Moisson." });
  }
  const requestedId = req.query.campagneId
    ? parsePositiveId(String(req.query.campagneId))
    : null;
  const campagne = await campagneCible(requestedId);
  if (!campagne) {
    return res.json({ campagne: null, resume: RESUME_VIDE });
  }
  const resume = await calculerResume({ campagneId: campagne.id });
  return res.json({
    campagne: {
      id: campagne.id,
      titre: campagne.titre,
      annee: campagne.annee,
      objectifGlobal: campagne.objectifGlobal,
    },
    resume,
  });
}

const FORMATS_RAPPORT = ["xlsx", "csv", "pdf"] as const;
const ENTETES_RAPPORT = [
  "Campagne",
  "Type",
  "Nom et prénoms",
  "Code membre",
  "Date de naissance",
  "Famille",
  "Zone",
  "Montant total",
  "Montant payé",
  "Reste à payer",
  "Statut",
  "Date de paiement",
];
/** Colonnes du PDF (indices dans ENTETES_RAPPORT) : Nom, Code, Famille, Type, Total, Payé, Reste, Statut. */
const INDEX_PDF = [2, 3, 5, 1, 7, 8, 9, 10];
const COLONNES_PDF: { titre: string; w: number; align: "left" | "right" }[] = [
  { titre: "Nom et prénoms", w: 150, align: "left" },
  { titre: "Code", w: 65, align: "left" },
  { titre: "Famille", w: 140, align: "left" },
  { titre: "Type", w: 55, align: "left" },
  { titre: "Montant total", w: 80, align: "right" },
  { titre: "Montant payé", w: 80, align: "right" },
  { titre: "Reste à payer", w: 80, align: "right" },
  { titre: "Statut", w: 70, align: "left" },
];

function fmtPdf(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function tronquer(s: string, largeur: number): string {
  const max = Math.floor((largeur - 4) / 4.4);
  return s.length > max ? `${s.slice(0, Math.max(0, max - 3))}...` : s;
}

/**
 * Rapport des cotisations Moisson (xlsx, csv ou pdf) avec les filtres de l'écran.
 * Aucune limite de lignes : le rapport contient toutes les cotisations filtrées.
 */
export async function rapport(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Accès refusé au rapport Moisson." });
  }
  const formatRaw = String(req.query.format ?? "xlsx").toLowerCase();
  const format = FORMATS_RAPPORT.find((f) => f === formatRaw);
  if (!format) {
    return res.status(400).json({ message: "Format invalide (xlsx, csv ou pdf)." });
  }

  const filtres = parseCotisationFiltres(req.query);
  const where = cotisationWhere(filtres);
  const [campagne, items, resume] = await Promise.all([
    filtres.campagneId
      ? prisma.campagneMoisson.findUnique({
          where: { id: filtres.campagneId },
          select: { titre: true, annee: true },
        })
      : Promise.resolve(null),
    prisma.cotisationMoisson.findMany({
      where,
      orderBy: [{ famille: "asc" }, { id: "asc" }],
      include: {
        campagne: { select: { titre: true, annee: true } },
        fidele: {
          select: { nomPrenoms: true, codeMembre: true, dateNaissance: true, zone: true },
        },
      },
    }),
    calculerResume(where),
  ]);

  const titreCampagne = campagne ? `${campagne.titre} (${campagne.annee})` : "Toutes les campagnes";
  const nomFichier = `rapport-cotisations-moisson-${new Date().toISOString().slice(0, 10)}`;

  const tableau: (string | number)[][] = items.map((c) => [
    c.campagne ? `${c.campagne.titre} (${c.campagne.annee})` : "",
    c.typeContributeur === "FAMILLE" ? "Famille" : "Membre",
    c.fidele?.nomPrenoms ?? "",
    c.fidele?.codeMembre ?? "",
    dateFR(c.fidele?.dateNaissance),
    libelleFamille(c.famille, c.familleNucleaireNom),
    c.fidele?.zone ?? "",
    c.montantAttendu,
    c.montantPaye,
    Math.max(0, c.montantAttendu - c.montantPaye),
    libelleStatut(c.statut),
    dateFR(c.datePaiement),
  ]);

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    const feuilleCotisations = XLSX.utils.aoa_to_sheet([ENTETES_RAPPORT, ...tableau]);
    XLSX.utils.book_append_sheet(wb, feuilleCotisations, "Cotisations");

    const feuilleResume = XLSX.utils.aoa_to_sheet([
      ["Rapport des cotisations Moisson"],
      ["Campagne", titreCampagne],
      ["Date du rapport", dateFR(new Date())],
      [],
      ["Indicateur", "Valeur"],
      ["Montant total", resume.totalAttendu],
      ["Montant payé", resume.totalPaye],
      ["Reste à payer", resume.resteAPayer],
      ["Taux de recouvrement (%)", resume.tauxRecouvrementPct],
      ["Nombre de cotisations", resume.nbCotisations],
      ["Soldées", resume.nbSoldees],
      ["En cours", resume.nbEnCours],
      ["Non soldées", resume.nbNonSoldees],
      [],
      ["Famille", "Montant total", "Montant payé", "Reste à payer", "Nombre"],
      ...resume.parFamille.map((f) => [f.famille, f.totalAttendu, f.totalPaye, f.resteAPayer, f.nb]),
    ]);
    XLSX.utils.book_append_sheet(wb, feuilleResume, "Résumé");

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", `attachment; filename="${nomFichier}.xlsx"`);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    return res.send(Buffer.from(buf));
  }

  if (format === "csv") {
    const echapper = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const contenu = [ENTETES_RAPPORT, ...tableau]
      .map((ligne) => ligne.map(echapper).join(";"))
      .join("\r\n");
    res.setHeader("Content-Disposition", `attachment; filename="${nomFichier}.csv"`);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    // BOM UTF-8 pour que Excel affiche correctement les accents
    return res.send("\uFEFF" + contenu);
  }

  // PDF
  const doc = new PDFDocument({ margin: 40, size: "A4", layout: "landscape" });
  res.setHeader("Content-Disposition", `attachment; filename="${nomFichier}.pdf"`);
  res.setHeader("Content-Type", "application/pdf");
  doc.pipe(res);

  doc.font("Helvetica-Bold").fontSize(16).text("Rapport des cotisations Moisson", { align: "center" });
  doc.font("Helvetica").fontSize(10).text(`Campagne : ${titreCampagne}`, { align: "center" });
  doc.text(`Généré le : ${dateFR(new Date())}`, { align: "center" });
  doc.moveDown(0.5);
  doc.fontSize(10).text(
    `Montant total : ${fmtPdf(resume.totalAttendu)}   |   Montant payé : ${fmtPdf(resume.totalPaye)}   |   Reste à payer : ${fmtPdf(resume.resteAPayer)}   |   Taux de recouvrement : ${resume.tauxRecouvrementPct} %`
  );
  doc.text(
    `Cotisations : ${resume.nbCotisations}   |   Soldées : ${resume.nbSoldees}   |   En cours : ${resume.nbEnCours}   |   Non soldées : ${resume.nbNonSoldees}`
  );
  doc.moveDown(0.8);

  const dessinerLigne = (valeurs: string[], gras: boolean) => {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 24) doc.addPage();
    const y = doc.y;
    doc.font(gras ? "Helvetica-Bold" : "Helvetica").fontSize(8);
    let x = doc.page.margins.left;
    COLONNES_PDF.forEach((col, i) => {
      doc.text(tronquer(valeurs[i] ?? "", col.w), x + 2, y, {
        width: col.w - 4,
        align: col.align,
        lineBreak: false,
      });
      x += col.w;
    });
    doc.y = y + 14;
  };

  dessinerLigne(COLONNES_PDF.map((c) => c.titre), true);
  doc
    .moveTo(doc.page.margins.left, doc.y - 3)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y - 3)
    .stroke();

  for (const l of tableau) {
    dessinerLigne(
      INDEX_PDF.map((idx, k) => (k >= 4 && k <= 6 ? fmtPdf(Number(l[idx])) : String(l[idx] ?? ""))),
      false
    );
  }

  dessinerLigne(
    ["TOTAL", "", "", "", fmtPdf(resume.totalAttendu), fmtPdf(resume.totalPaye), fmtPdf(resume.resteAPayer), ""],
    true
  );

  return doc.end();
}

export async function createCotisation(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const body = cotisationCreateSchema.parse(req.body);

  if (body.typeContributeur === "MEMBRE" && !body.fideleId) {
    return res
      .status(400)
      .json({ message: "Sélectionnez un membre pour une cotisation individuelle." });
  }
  if (body.typeContributeur === "FAMILLE" && !body.famille) {
    return res
      .status(400)
      .json({ message: "Sélectionnez une famille pour une cotisation familiale." });
  }
  if (body.famille === "Famille nucléaire" && !body.familleNucleaireNom?.trim()) {
    return res.status(400).json({
      message: "Indiquez le nom et prénoms pour la famille nucléaire.",
    });
  }

  let resolvedFamille = body.famille ?? null;
  let resolvedNucleaire =
    body.famille === "Famille nucléaire"
      ? body.familleNucleaireNom?.trim() || null
      : null;

  if (body.fideleId) {
    const fidele = await prisma.fidele.findUnique({
      where: { id: body.fideleId },
      select: { id: true, famille: true, familleNucleaireNom: true },
    });
    if (!fidele) {
      return res.status(400).json({ message: "Membre introuvable" });
    }
    if (!resolvedFamille && fidele.famille) {
      resolvedFamille = fidele.famille;
      if (fidele.famille === "Famille nucléaire" && !resolvedNucleaire) {
        resolvedNucleaire = fidele.familleNucleaireNom ?? null;
      }
    }
  }

  const statut = resolveStatut(body.montantAttendu, body.montantPaye, body.statut);

  const created = await prisma.cotisationMoisson.create({
    data: {
      campagneId: body.campagneId,
      typeContributeur: body.typeContributeur,
      fideleId: body.fideleId ?? null,
      famille: resolvedFamille,
      familleNucleaireNom: resolvedNucleaire,
      montantAttendu: body.montantAttendu,
      montantPaye: body.montantPaye,
      statut,
      datePaiement:
        body.datePaiement ?? (body.montantPaye > 0 ? new Date() : null),
      notes: body.notes ?? null,
    },
    include: {
      campagne: { select: { id: true, titre: true, annee: true } },
      fidele: {
        select: {
          id: true,
          nomPrenoms: true,
          codeMembre: true,
          famille: true,
          familleNucleaireNom: true,
        },
      },
    },
  });

  return res.status(201).json(created);
}

export async function updateCotisation(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Identifiant invalide" });
  const body = cotisationUpdateSchema.parse(req.body);

  const existing = await prisma.cotisationMoisson.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ message: "Cotisation Moisson introuvable" });
  }

  const montantAttendu = body.montantAttendu ?? existing.montantAttendu;
  const montantPaye = body.montantPaye ?? existing.montantPaye;
  const statut = resolveStatut(montantAttendu, montantPaye, body.statut);

  const nextFamille = body.famille !== undefined ? body.famille : existing.famille;
  const nextNucleaire =
    nextFamille === "Famille nucléaire"
      ? (body.familleNucleaireNom !== undefined
          ? body.familleNucleaireNom?.trim() || null
          : existing.familleNucleaireNom)
      : null;

  const updated = await prisma.cotisationMoisson.update({
    where: { id },
    data: {
      typeContributeur: body.typeContributeur,
      fideleId: body.fideleId,
      famille: nextFamille,
      familleNucleaireNom: nextNucleaire,
      montantAttendu,
      montantPaye,
      statut,
      datePaiement: body.datePaiement,
      notes: body.notes,
    },
  });
  return res.json(updated);
}

export async function deleteCotisation(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Identifiant invalide" });
  try {
    await prisma.cotisationMoisson.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Cotisation Moisson introuvable" });
  }
}

/** Recherche légère de fidèles pour enregistrer une cotisation Moisson. */
export async function searchFideles(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const search = String(req.query.search ?? "").trim();
  const items = await prisma.fidele.findMany({
    where: search
      ? {
          OR: [
            { nomPrenoms: { contains: search } },
            { codeMembre: { contains: search } },
          ],
        }
      : { estActif: true },
    orderBy: { nomPrenoms: "asc" },
    take: 25,
    select: {
      id: true,
      nomPrenoms: true,
      codeMembre: true,
      dateNaissance: true,
      famille: true,
      familleNucleaireNom: true,
    },
  });
  return res.json({ data: items });
}

/**
 * Enregistre ou met à jour le versement Moisson d’un fidèle (Trésorier + vue globale).
 * Met automatiquement à jour montantPaye, resteAPayer et statut sur la fiche du fidèle.
 */
export async function enregistrerVersement(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonCotisations(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const body = versementFideleSchema.parse(req.body);

  const [campagne, fidele] = await Promise.all([
    prisma.campagneMoisson.findUnique({ where: { id: body.campagneId }, select: { id: true } }),
    prisma.fidele.findUnique({
      where: { id: body.fideleId },
      select: {
        id: true,
        nomPrenoms: true,
        codeMembre: true,
        dateNaissance: true,
        famille: true,
        familleNucleaireNom: true,
      },
    }),
  ]);
  if (!campagne) {
    return res.status(404).json({ message: "Campagne Moisson introuvable" });
  }
  if (!fidele) {
    return res.status(404).json({ message: "Fidèle introuvable" });
  }

  const existing = await prisma.cotisationMoisson.findFirst({
    where: {
      campagneId: body.campagneId,
      fideleId: body.fideleId,
      typeContributeur: "MEMBRE",
    },
    orderBy: { id: "asc" },
  });

  const nextAttendu =
    body.montantAttendu !== undefined
      ? body.montantAttendu
      : existing?.montantAttendu ?? 0;
  const nextPaye =
    body.mode === "REMPLACER"
      ? body.montantVerse
      : (existing?.montantPaye ?? 0) + body.montantVerse;
  const resteAPayer = Math.max(0, nextAttendu - nextPaye);
  const statut =
    nextAttendu > 0
      ? nextPaye >= nextAttendu
        ? StatutPaiement.PAYE
        : StatutPaiement.EN_ATTENTE
      : nextPaye > 0
        ? StatutPaiement.PAYE
        : StatutPaiement.EN_ATTENTE;

  const saved = existing
    ? await prisma.cotisationMoisson.update({
        where: { id: existing.id },
        data: {
          montantAttendu: nextAttendu,
          montantPaye: nextPaye,
          statut,
          datePaiement: nextPaye > 0 ? new Date() : existing.datePaiement,
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
        },
        include: {
          campagne: { select: { id: true, titre: true, annee: true } },
          fidele: {
            select: {
              id: true,
              nomPrenoms: true,
              codeMembre: true,
              dateNaissance: true,
              famille: true,
              familleNucleaireNom: true,
            },
          },
        },
      })
    : await prisma.cotisationMoisson.create({
        data: {
          campagneId: body.campagneId,
          fideleId: body.fideleId,
          typeContributeur: "MEMBRE",
          famille: fidele.famille ?? null,
          familleNucleaireNom:
            fidele.famille === "Famille nucléaire"
              ? fidele.familleNucleaireNom ?? null
              : null,
          montantAttendu: nextAttendu,
          montantPaye: nextPaye,
          statut,
          datePaiement: nextPaye > 0 ? new Date() : null,
          notes: body.notes ?? null,
        },
        include: {
          campagne: { select: { id: true, titre: true, annee: true } },
          fidele: {
            select: {
              id: true,
              nomPrenoms: true,
              codeMembre: true,
              dateNaissance: true,
              famille: true,
              familleNucleaireNom: true,
            },
          },
        },
      });

  return res.status(existing ? 200 : 201).json({
    ...saved,
    resteAPayer,
  });
}

/** Formulaire Moisson : liste des enregistrements (nom, prénom, titre, église). */
export async function listParticipants(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const campagneId = req.query.campagneId
    ? parsePositiveId(String(req.query.campagneId))
    : null;
  const items = await prisma.participantMoisson.findMany({
    where: campagneId ? { campagneId } : undefined,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return res.json(items);
}

export async function createParticipant(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const body = participantCreateSchema.parse(req.body);
  const created = await prisma.participantMoisson.create({
    data: {
      campagneId: body.campagneId ?? null,
      nom: body.nom,
      prenom: body.prenom,
      titre: body.titre,
      eglise: body.eglise,
    },
  });
  return res.status(201).json(created);
}

export async function deleteParticipant(req: Request, res: Response) {
  if (!req.auth || !canViewMoissonGlobal(req.auth)) {
    return res.status(403).json({ message: "Permission refusée." });
  }
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Identifiant invalide" });
  try {
    await prisma.participantMoisson.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Enregistrement introuvable" });
  }
}
