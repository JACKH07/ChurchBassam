import { Request, Response } from "express";
import { prisma } from "../prisma";
import { StatutPaiement, TypeOffrande } from "@prisma/client";
import { z } from "zod";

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
  const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
  const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
  const start = new Date(annee, mois - 1, 1);
  const end = new Date(annee, mois, 0, 23, 59, 59);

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

  const recettesOffrandes = offrandes._sum.montant ?? 0;
  const recettesDons = dons._sum.montant ?? 0;
  const recettesCotisations = cotisations._sum.montant ?? 0;
  const totalDepenses = depenses._sum.montant ?? 0;
  const totalRecettes = recettesOffrandes + recettesDons + recettesCotisations;
  const solde = totalRecettes - totalDepenses;

  return res.json({
    periode: { mois, annee },
    recettes: {
      offrandes: recettesOffrandes,
      dons: recettesDons,
      cotisations: recettesCotisations,
      total: totalRecettes,
    },
    depenses: totalDepenses,
    solde,
    devise: "FCFA",
  });
}
