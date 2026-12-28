import { Request, Response } from "express";
import { prisma } from "../prisma";
import { StatutPaiement, TypeOffrande } from "@prisma/client";
import { z } from "zod";
import { calculerBilan, periodeMois, PeriodeInvalideError } from "../services/financeCalculs";
import { dateFR, envoyerDocument, montantFCFA, parseFormatExport } from "../services/exportFichiers";

const offrandeBody = z.object({
  culteId: z.number().int().positive(),
  montant: z.number().positive(),
  type: z.nativeEnum(TypeOffrande),
  description: z.string().optional().nullable(),
});

const cotisationBody = z.object({
  fideleId: z.number().int().positive(),
  montant: z.number().nonnegative(),
  mois: z.number().int().min(1).max(12),
  annee: z.number().int().min(2000).max(2100),
  statut: z.nativeEnum(StatutPaiement).optional(),
});

const donBody = z.object({
  fideleId: z.number().int().positive().optional().nullable(),
  montant: z.number().positive(),
  objet: z.string().optional().nullable(),
  date: z.coerce.date().optional(),
});

const depenseBody = z.object({
  libelle: z.string().min(1),
  montant: z.number().positive(),
  categorie: z.string().min(1),
  date: z.coerce.date().optional(),
  justificatif: z.string().optional().nullable(),
  approuvePar: z.number().int().optional().nullable(),
});

export async function offrandesParCulte(req: Request, res: Response) {
  const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
  const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
  const start = new Date(annee, mois - 1, 1);
  const end = new Date(annee, mois, 0, 23, 59, 59);
  const cultes = await prisma.culte.findMany({
    where: { date: { gte: start, lte: end } },
    include: {
      offrandes: true,
      _count: { select: { presences: true } },
    },
    orderBy: { date: "asc" },
  });
  const data = cultes.map((c) => ({
    culte: { id: c.id, titre: c.titre, date: c.date, type: c.type },
    totalOffrandes: c.offrandes.reduce((s, o) => s + o.montant, 0),
    nbOffrandes: c.offrandes.length,
  }));
  return res.json({ periode: { mois, annee }, data });
}

export async function createOffrande(req: Request, res: Response) {
  const body = offrandeBody.parse(req.body);
  const o = await prisma.offrande.create({ data: body });
  return res.status(201).json(o);
}

export async function deleteOffrande(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.offrande.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Offrande introuvable" });
  }
}

export async function listOffrandes(req: Request, res: Response) {
  const limit = Math.min(Number(req.query.limit) || 200, 500);
  const items = await prisma.offrande.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      culte: { select: { id: true, titre: true, date: true } },
    },
  });
  return res.json(items);
}

export async function deleteCotisation(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.cotisation.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Cotisation introuvable" });
  }
}

export async function deleteDon(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.don.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Don introuvable" });
  }
}

export async function deleteDepense(req: Request, res: Response) {
  const id = Number(req.params.id);
  try {
    await prisma.depenseEglise.delete({ where: { id } });
    return res.status(204).send();
  } catch {
    return res.status(404).json({ message: "Dépense introuvable" });
  }
}

export async function listCotisations(req: Request, res: Response) {
  const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
  const items = await prisma.cotisation.findMany({
    where: { annee },
    include: { fidele: { select: { id: true, nomPrenoms: true, codeMembre: true } } },
    orderBy: [{ fideleId: "asc" }, { mois: "asc" }],
  });
  return res.json(items);
}

export async function createCotisation(req: Request, res: Response) {
  const body = cotisationBody.parse(req.body);
  const c = await prisma.cotisation.upsert({
    where: {
      fideleId_mois_annee: {
        fideleId: body.fideleId,
        mois: body.mois,
        annee: body.annee,
      },
    },
    create: {
      fideleId: body.fideleId,
      montant: body.montant,
      mois: body.mois,
      annee: body.annee,
      statut: body.statut ?? StatutPaiement.EN_ATTENTE,
    },
    update: {
      montant: body.montant,
      statut: body.statut ?? undefined,
    },
  });
  return res.status(201).json(c);
}

export async function listDons(req: Request, res: Response) {
  const items = await prisma.don.findMany({
    orderBy: { date: "desc" },
    take: 500,
    include: { fidele: { select: { id: true, nomPrenoms: true, codeMembre: true } } },
  });
  return res.json(items);
}

export async function createDon(req: Request, res: Response) {
  const body = donBody.parse(req.body);
  const d = await prisma.don.create({
    data: {
      fideleId: body.fideleId ?? undefined,
      montant: body.montant,
      objet: body.objet ?? undefined,
      date: body.date ?? new Date(),
    },
  });
  return res.status(201).json(d);
}

export async function listDepenses(req: Request, res: Response) {
  const items = await prisma.depenseEglise.findMany({
    orderBy: { date: "desc" },
    take: 500,
  });
  return res.json(items);
}

export async function createDepense(req: Request, res: Response) {
  const body = depenseBody.parse(req.body);
  const d = await prisma.depenseEglise.create({ data: body });
  return res.status(201).json(d);
}

export async function bilan(req: Request, res: Response) {
  let periode: ReturnType<typeof periodeMois>;
  try {
    periode = periodeMois(req.query.mois, req.query.annee);
  } catch (e) {
    if (e instanceof PeriodeInvalideError) {
      return res.status(400).json({ message: e.message });
    }
    throw e;
  }
  const { mois, annee, debut: start, fin: end } = periode;

  const [offrandes, dons, cotisations, depenses] = await Promise.all([
    prisma.offrande.aggregate({
      where: {
        culte: { date: { gte: start, lte: end } },
      },
      _sum: { montant: true },
    }),
    prisma.don.aggregate({
      where: { date: { gte: start, lte: end } },
      _sum: { montant: true },
    }),
    prisma.cotisation.aggregate({
      where: {
        annee,
        mois,
        statut: StatutPaiement.PAYE,
      },
      _sum: { montant: true },
    }),
    prisma.depenseEglise.aggregate({
      where: { date: { gte: start, lte: end } },
      _sum: { montant: true },
    }),
  ]);

  const resultat = calculerBilan({
    offrandes: offrandes._sum.montant,
    dons: dons._sum.montant,
    cotisations: cotisations._sum.montant,
    depenses: depenses._sum.montant,
  });

  return res.json({
    periode: { mois, annee },
    ...resultat,
    devise: "FCFA",
  });
}

const LIBELLES_STATUT: Record<StatutPaiement, string> = {
  PAYE: "Payé",
  EN_ATTENTE: "En attente",
  RETARD: "En retard",
};

/** Export du mois (offrandes, dons, cotisations, dépenses + bilan) en Excel ou PDF. */
export async function exportFinances(req: Request, res: Response) {
  const format = parseFormatExport(req.query.format);
  if (!format) return res.status(400).json({ message: "Format invalide (xlsx ou pdf)." });
  let periode: ReturnType<typeof periodeMois>;
  try {
    periode = periodeMois(req.query.mois, req.query.annee);
  } catch (e) {
    if (e instanceof PeriodeInvalideError) return res.status(400).json({ message: e.message });
    throw e;
  }
  const { mois, annee, debut, fin } = periode;
  const dansLeMois = { gte: debut, lte: fin };

  const [offrandes, dons, cotisations, depenses] = await Promise.all([
    prisma.offrande.findMany({
      where: { culte: { date: dansLeMois } },
      include: { culte: { select: { titre: true, date: true } } },
      orderBy: { culte: { date: "asc" } },
    }),
    prisma.don.findMany({
      where: { date: dansLeMois },
      include: { fidele: { select: { nomPrenoms: true } } },
      orderBy: { date: "asc" },
    }),
    prisma.cotisation.findMany({
      where: { mois, annee },
      include: { fidele: { select: { nomPrenoms: true, codeMembre: true } } },
      orderBy: { fidele: { nomPrenoms: "asc" } },
    }),
    prisma.depenseEglise.findMany({ where: { date: dansLeMois }, orderBy: { date: "asc" } }),
  ]);

  const somme = (l: { montant: number }[]) => l.reduce((s, x) => s + x.montant, 0);
  const b = calculerBilan({
    offrandes: somme(offrandes),
    dons: somme(dons),
    cotisations: somme(cotisations.filter((c) => c.statut === StatutPaiement.PAYE)),
    depenses: somme(depenses),
  });
  const libelleMois = new Date(annee, mois - 1, 1).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });

  return envoyerDocument(res, format, {
    titre: "CMA Grand-Bassam — Finances",
    sousTitre: `Période : ${libelleMois}`,
    resume: [
      `Offrandes : ${montantFCFA(b.recettes.offrandes)} — Dons : ${montantFCFA(b.recettes.dons)} — Cotisations payées : ${montantFCFA(b.recettes.cotisations)}`,
      `Total recettes : ${montantFCFA(b.recettes.total)} — Dépenses : ${montantFCFA(b.depenses)} — Solde : ${montantFCFA(b.solde)}`,
    ],
    nomFichier: `finances-${annee}-${String(mois).padStart(2, "0")}`,
    tableaux: [
      {
        nom: "Offrandes",
        colonnes: [
          { titre: "Date", largeur: 60 },
          { titre: "Culte", largeur: 200 },
          { titre: "Type", largeur: 100 },
          { titre: "Description", largeur: 200 },
          { titre: "Montant (FCFA)", largeur: 90 },
        ],
        lignes: offrandes.map((o) => [dateFR(o.culte.date), o.culte.titre, o.type, o.description, o.montant]),
      },
      {
        nom: "Dons",
        colonnes: [
          { titre: "Date", largeur: 60 },
          { titre: "Donateur", largeur: 200 },
          { titre: "Objet", largeur: 300 },
          { titre: "Montant (FCFA)", largeur: 90 },
        ],
        lignes: dons.map((d) => [dateFR(d.date), d.fidele?.nomPrenoms ?? "Anonyme", d.objet, d.montant]),
      },
      {
        nom: "Cotisations",
        colonnes: [
          { titre: "Code membre", largeur: 110 },
          { titre: "Fidèle", largeur: 250 },
          { titre: "Statut", largeur: 90 },
          { titre: "Montant (FCFA)", largeur: 90 },
        ],
        lignes: cotisations.map((c) => [
          c.fidele.codeMembre,
          c.fidele.nomPrenoms,
          LIBELLES_STATUT[c.statut],
          c.montant,
        ]),
      },
      {
        nom: "Dépenses",
        colonnes: [
          { titre: "Date", largeur: 60 },
          { titre: "Libellé", largeur: 250 },
          { titre: "Catégorie", largeur: 120 },
          { titre: "Montant (FCFA)", largeur: 90 },
        ],
        lignes: depenses.map((d) => [dateFR(d.date), d.libelle, d.categorie, d.montant]),
      },
    ],
  });
}
