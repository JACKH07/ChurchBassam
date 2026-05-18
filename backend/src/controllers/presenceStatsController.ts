import { Request, Response } from "express";
import { prisma } from "../prisma";
import {
  fideleWhereCommunaute,
  mergeFideleWhere,
  presenceWhereFideleCommunaute,
} from "../utils/communauteScope";

/** Taux de présence : présences marquées présentes / (cultes × membres actifs) approximé par culte */
export async function stats(req: Request, res: Response) {
  const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
  const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
  const start = new Date(annee, mois - 1, 1);
  const end = new Date(annee, mois, 0, 23, 59, 59);
  const auth = req.auth!;

  const cultes = await prisma.culte.findMany({
    where: { date: { gte: start, lte: end } },
    select: { id: true, date: true, titre: true },
  });
  const culteIds = cultes.map((c) => c.id);
  const presExtra = presenceWhereFideleCommunaute(auth);
  const actifs = await prisma.fidele.count({
    where: mergeFideleWhere({ estActif: true }, auth),
  });
  const presences = await prisma.presence.groupBy({
    by: ["culteId"],
    where: {
      culteId: { in: culteIds },
      present: true,
      ...presExtra,
    },
    _count: true,
  });
  const map = new Map(presences.map((p) => [p.culteId, p._count]));
  const parCulte = cultes.map((c) => ({
    culteId: c.id,
    date: c.date,
    titre: c.titre,
    presents: map.get(c.id) ?? 0,
    taux: actifs > 0 ? Math.round(((map.get(c.id) ?? 0) / actifs) * 1000) / 10 : 0,
  }));
  const totalPresents = presences.reduce((s, p) => s + p._count, 0);
  const denom = actifs * Math.max(cultes.length, 1);
  const tauxMoyen = denom > 0 ? Math.round((totalPresents / denom) * 1000) / 10 : 0;

  return res.json({
    periode: { mois, annee },
    membresActifs: actifs,
    nbCultes: cultes.length,
    tauxMoyenPct: tauxMoyen,
    parCulte,
  });
}

/** Séries 12 derniers mois pour graphique dashboard */
export async function series12Mois(req: Request, res: Response) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const zoneScope = fideleWhereCommunaute(req.auth!);
  const zone = typeof zoneScope.zone === "string" ? zoneScope.zone : null;

  const rows =
    zone != null
      ? await prisma.$queryRaw<
          { annee: number; moisIndex: number; presents: bigint; cultes: bigint }[]
        >`
          SELECT
            YEAR(c.date) AS annee,
            MONTH(c.date) AS moisIndex,
            SUM(CASE WHEN p.present = true AND f.zone = ${zone} THEN 1 ELSE 0 END) AS presents,
            COUNT(DISTINCT c.id) AS cultes
          FROM Culte c
          LEFT JOIN Presence p ON p.culteId = c.id
          LEFT JOIN Fidele f ON f.id = p.fideleId
          WHERE c.date >= ${first}
            AND c.date < ${last}
          GROUP BY YEAR(c.date), MONTH(c.date)
          ORDER BY YEAR(c.date), MONTH(c.date)
        `
      : await prisma.$queryRaw<
          { annee: number; moisIndex: number; presents: bigint; cultes: bigint }[]
        >`
          SELECT
            YEAR(c.date) AS annee,
            MONTH(c.date) AS moisIndex,
            SUM(CASE WHEN p.present = true THEN 1 ELSE 0 END) AS presents,
            COUNT(DISTINCT c.id) AS cultes
          FROM Culte c
          LEFT JOIN Presence p ON p.culteId = c.id
          WHERE c.date >= ${first}
            AND c.date < ${last}
          GROUP BY YEAR(c.date), MONTH(c.date)
          ORDER BY YEAR(c.date), MONTH(c.date)
        `;

  const map = new Map(
    rows.map((r) => [
      `${r.annee}-${r.moisIndex}`,
      { presents: Number(r.presents ?? 0), cultes: Number(r.cultes ?? 0) },
    ])
  );

  const series: {
    mois: string;
    annee: number;
    moisIndex: number;
    presents: number;
    cultes: number;
  }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
    const hit = map.get(key);
    series.push({
      mois: d.toLocaleString("fr-FR", { month: "short" }),
      annee: d.getFullYear(),
      moisIndex: d.getMonth() + 1,
      presents: hit?.presents ?? 0,
      cultes: hit?.cultes ?? 0,
    });
  }
  return res.json(series);
}
