import { Request, Response } from "express";
import { prisma } from "../prisma";
import { StatutActivite } from "@prisma/client";

export async function summary(_req: Request, res: Response) {
  const now = new Date();
  const startMois = new Date(now.getFullYear(), now.getMonth(), 1);
  const endMois = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const actifs = await prisma.fidele.count({ where: { estActif: true } });

  const cultesMois = await prisma.culte.findMany({
    where: { date: { gte: startMois, lte: endMois } },
    select: { id: true },
  });
  const ids = cultesMois.map((c) => c.id);
  const membresActifs = actifs;
  const presents = await prisma.presence.count({
    where: { culteId: { in: ids }, present: true },
  });
  const denom = membresActifs * Math.max(cultesMois.length, 1);
  const tauxPresenceMois =
    denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;

  const offrandesMois = await prisma.offrande.aggregate({
    where: { culte: { date: { gte: startMois, lte: endMois } } },
    _sum: { montant: true },
  });

  const evenements = await prisma.activite.findMany({
    where: {
      dateDebut: { gte: now },
      statut: { in: [StatutActivite.PLANIFIE, StatutActivite.EN_COURS] },
    },
    orderBy: { dateDebut: "asc" },
    take: 5,
  });

  return res.json({
    kpi: {
      totalMembresActifs: actifs,
      tauxPresenceMoyenMoisPct: tauxPresenceMois,
      totalOffrandesMoisFCFA: offrandesMois._sum.montant ?? 0,
      evenementsAVenir: evenements.length,
    },
    prochainsEvenements: evenements,
  });
}
