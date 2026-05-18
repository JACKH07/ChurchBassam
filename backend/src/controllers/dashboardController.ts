import { Request, Response } from "express";
import { prisma } from "../prisma";
import { StatutActivite, StatutPaiement } from "@prisma/client";
import { fideleWhereCommunaute, mergeFideleWhere } from "../utils/communauteScope";
import { ROLES_FINANCES, ROLES_DASHBOARD_PAR_COMMUNAUTE } from "../constants/permissions";
import {
  COMMUNAUTES_ZONES,
  type CommunauteZone,
  zoneValuesForOfficial,
} from "../constants/communautes";
import { queryFamillesStats } from "../utils/familleStats";

function fideleWhereZone(official: CommunauteZone) {
  const values = zoneValuesForOfficial(official);
  return { zone: { in: values } };
}

async function kpiPourZone(official: CommunauteZone, startMois: Date, endMois: Date, mois: number, annee: number) {
  const zWhere = fideleWhereZone(official);

  const [totalMembres, membresActifs, adultes, enfants, orphelins] = await Promise.all([
    prisma.fidele.count({ where: zWhere }),
    prisma.fidele.count({ where: { ...zWhere, estActif: true } }),
    prisma.fidele.count({ where: { ...zWhere, categorie: "ADULTE" } }),
    prisma.fidele.count({ where: { ...zWhere, categorie: "ECOLE_DIMANCHE" } }),
    prisma.fidele.count({
      where: {
        ...zWhere,
        categorie: "ECOLE_DIMANCHE",
        statutFamilialEnfant: "ORPHELIN",
      },
    }),
  ]);

  const cultesMois = await prisma.culte.findMany({
    where: { date: { gte: startMois, lte: endMois } },
    select: { id: true },
  });
  const culteIds = cultesMois.map((c) => c.id);
  const presents =
    culteIds.length > 0
      ? await prisma.presence.count({
          where: {
            culteId: { in: culteIds },
            present: true,
            fidele: zWhere,
          },
        })
      : 0;
  const denom = membresActifs * Math.max(cultesMois.length, 1);
  const tauxPresenceMoisPct =
    denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;

  const cotisationsMoisFCFA =
    (
      await prisma.cotisation.aggregate({
        where: {
          mois,
          annee,
          statut: StatutPaiement.PAYE,
          fidele: zWhere,
        },
        _sum: { montant: true },
      })
    )._sum.montant ?? 0;

  const hommes = await prisma.fidele.count({ where: { ...zWhere, genre: "M" } });
  const femmes = await prisma.fidele.count({ where: { ...zWhere, genre: "F" } });
  const byFamille = await queryFamillesStats(official);

  return {
    zone: official,
    totalMembres,
    membresActifs,
    membresInactifs: Math.max(0, totalMembres - membresActifs),
    adultes,
    enfants,
    orphelins,
    hommes,
    femmes,
    tauxPresenceMoisPct,
    cotisationsMoisFCFA,
    nbCultesMois: cultesMois.length,
    byFamille,
    nbFamilles: byFamille.length,
  };
}

export async function summary(req: Request, res: Response) {
  const now = new Date();
  const startMois = new Date(now.getFullYear(), now.getMonth(), 1);
  const endMois = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const fScope = fideleWhereCommunaute(req.auth!);
  const actifs = await prisma.fidele.count({
    where: mergeFideleWhere({ estActif: true }, req.auth!),
  });

  const cultesMois = await prisma.culte.findMany({
    where: { date: { gte: startMois, lte: endMois } },
    select: { id: true },
  });
  const ids = cultesMois.map((c) => c.id);
  const membresActifs = actifs;
  const presents = await prisma.presence.count({
    where: {
      culteId: { in: ids },
      present: true,
      ...(Object.keys(fScope).length > 0 ? { fidele: fScope } : {}),
    },
  });
  const denom = membresActifs * Math.max(cultesMois.length, 1);
  const tauxPresenceMois =
    denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;

  const peutVoirFinancesEglise = ROLES_FINANCES.includes(req.auth!.role);
  const totalOffrandesMoisFCFA = peutVoirFinancesEglise
    ? (
        await prisma.offrande.aggregate({
          where: { culte: { date: { gte: startMois, lte: endMois } } },
          _sum: { montant: true },
        })
      )._sum.montant ?? 0
    : 0;

  const evenements = await prisma.activite.findMany({
    where: {
      dateDebut: { gte: now },
      statut: { in: [StatutActivite.PLANIFIE, StatutActivite.EN_COURS] },
    },
    orderBy: { dateDebut: "asc" },
    take: 5,
  });

  const [totalMembres, nbDepartements, nbZones, dernierCulte] = await Promise.all([
    prisma.fidele.count({ where: mergeFideleWhere({}, req.auth!) }),
    prisma.departement.count(),
    prisma.zone.count(),
    prisma.culte.findFirst({
      where: { date: { lte: now } },
      orderBy: { date: "desc" },
      select: { id: true, titre: true, date: true, nbPresents: true },
    }),
  ]);

  return res.json({
    kpi: {
      totalMembresActifs: actifs,
      totalMembres,
      membresInactifs: Math.max(0, totalMembres - actifs),
      nbCultesMois: cultesMois.length,
      nbDepartements,
      nbZones,
      tauxPresenceMoyenMoisPct: tauxPresenceMois,
      totalOffrandesMoisFCFA,
      evenementsAVenir: evenements.length,
    },
    dernierCulte,
    prochainsEvenements: evenements,
  });
}

/** Indicateurs détaillés par communauté officielle (pasteur / super admin). */
export async function parCommunaute(req: Request, res: Response) {
  if (!req.auth || !ROLES_DASHBOARD_PAR_COMMUNAUTE.includes(req.auth.role)) {
    return res.status(403).json({ message: "Permission refusée" });
  }

  const now = new Date();
  const mois = now.getMonth() + 1;
  const annee = now.getFullYear();
  const startMois = new Date(annee, mois - 1, 1);
  const endMois = new Date(annee, mois, 0, 23, 59, 59);

  const [communautes, familles] = await Promise.all([
    Promise.all(COMMUNAUTES_ZONES.map((z) => kpiPourZone(z, startMois, endMois, mois, annee))),
    queryFamillesStats(),
  ]);

  const zonesOfficielles = [
    ...new Set(COMMUNAUTES_ZONES.flatMap((z) => zoneValuesForOfficial(z))),
  ];
  const autresMembres = await prisma.fidele.count({
    where: {
      zone: { not: null },
      NOT: { zone: { in: zonesOfficielles } },
    },
  });

  const sansZone = await prisma.fidele.count({
    where: { OR: [{ zone: null }, { zone: "" }] },
  });

  const totaux = communautes.reduce(
    (acc, c) => ({
      totalMembres: acc.totalMembres + c.totalMembres,
      membresActifs: acc.membresActifs + c.membresActifs,
      cotisationsMoisFCFA: acc.cotisationsMoisFCFA + c.cotisationsMoisFCFA,
    }),
    { totalMembres: 0, membresActifs: 0, cotisationsMoisFCFA: 0 }
  );

  return res.json({
    periode: { mois, annee },
    communautes,
    familles,
    autres: { zone: "AUTRES", totalMembres: autresMembres },
    sansZone: { totalMembres: sansZone },
    totaux,
  });
}
