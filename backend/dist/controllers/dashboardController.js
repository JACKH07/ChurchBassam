"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summary = summary;
exports.parCommunaute = parCommunaute;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
const communauteScope_1 = require("../utils/communauteScope");
const permissions_1 = require("../constants/permissions");
const communautes_1 = require("../constants/communautes");
const familleStats_1 = require("../utils/familleStats");
function fideleWhereZone(official) {
    const values = (0, communautes_1.zoneValuesForOfficial)(official);
    return { zone: { in: values } };
}
async function kpiPourZone(official, startMois, endMois, mois, annee) {
    const zWhere = fideleWhereZone(official);
    const [totalMembres, membresActifs, adultes, enfants, orphelins] = await Promise.all([
        prisma_1.prisma.fidele.count({ where: zWhere }),
        prisma_1.prisma.fidele.count({ where: { ...zWhere, estActif: true } }),
        prisma_1.prisma.fidele.count({ where: { ...zWhere, categorie: "ADULTE" } }),
        prisma_1.prisma.fidele.count({ where: { ...zWhere, categorie: "ECOLE_DIMANCHE" } }),
        prisma_1.prisma.fidele.count({
            where: {
                ...zWhere,
                categorie: "ECOLE_DIMANCHE",
                statutFamilialEnfant: "ORPHELIN",
            },
        }),
    ]);
    const cultesMois = await prisma_1.prisma.culte.findMany({
        where: { date: { gte: startMois, lte: endMois } },
        select: { id: true },
    });
    const culteIds = cultesMois.map((c) => c.id);
    const presents = culteIds.length > 0
        ? await prisma_1.prisma.presence.count({
            where: {
                culteId: { in: culteIds },
                present: true,
                fidele: zWhere,
            },
        })
        : 0;
    const denom = membresActifs * Math.max(cultesMois.length, 1);
    const tauxPresenceMoisPct = denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;
    const cotisationsMoisFCFA = (await prisma_1.prisma.cotisation.aggregate({
        where: {
            mois,
            annee,
            statut: client_1.StatutPaiement.PAYE,
            fidele: zWhere,
        },
        _sum: { montant: true },
    }))._sum.montant ?? 0;
    const hommes = await prisma_1.prisma.fidele.count({ where: { ...zWhere, genre: "M" } });
    const femmes = await prisma_1.prisma.fidele.count({ where: { ...zWhere, genre: "F" } });
    const byFamille = await (0, familleStats_1.queryFamillesStats)(official);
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
async function summary(req, res) {
    const now = new Date();
    const startMois = new Date(now.getFullYear(), now.getMonth(), 1);
    const endMois = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const fScope = (0, communauteScope_1.fideleWhereCommunaute)(req.auth);
    const actifs = await prisma_1.prisma.fidele.count({
        where: (0, communauteScope_1.mergeFideleWhere)({ estActif: true }, req.auth),
    });
    const cultesMois = await prisma_1.prisma.culte.findMany({
        where: { date: { gte: startMois, lte: endMois } },
        select: { id: true },
    });
    const ids = cultesMois.map((c) => c.id);
    const membresActifs = actifs;
    const presents = await prisma_1.prisma.presence.count({
        where: {
            culteId: { in: ids },
            present: true,
            ...(Object.keys(fScope).length > 0 ? { fidele: fScope } : {}),
        },
    });
    const denom = membresActifs * Math.max(cultesMois.length, 1);
    const tauxPresenceMois = denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;
    const peutVoirFinancesEglise = permissions_1.ROLES_FINANCES.includes(req.auth.role);
    const totalOffrandesMoisFCFA = peutVoirFinancesEglise
        ? (await prisma_1.prisma.offrande.aggregate({
            where: { culte: { date: { gte: startMois, lte: endMois } } },
            _sum: { montant: true },
        }))._sum.montant ?? 0
        : 0;
    const evenements = await prisma_1.prisma.activite.findMany({
        where: {
            dateDebut: { gte: now },
            statut: { in: [client_1.StatutActivite.PLANIFIE, client_1.StatutActivite.EN_COURS] },
        },
        orderBy: { dateDebut: "asc" },
        take: 5,
    });
    const [totalMembres, nbDepartements, nbZones, dernierCulte] = await Promise.all([
        prisma_1.prisma.fidele.count({ where: (0, communauteScope_1.mergeFideleWhere)({}, req.auth) }),
        prisma_1.prisma.departement.count(),
        prisma_1.prisma.zone.count(),
        prisma_1.prisma.culte.findFirst({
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
async function parCommunaute(req, res) {
    if (!req.auth || !permissions_1.ROLES_DASHBOARD_PAR_COMMUNAUTE.includes(req.auth.role)) {
        return res.status(403).json({ message: "Permission refusée" });
    }
    const now = new Date();
    const mois = now.getMonth() + 1;
    const annee = now.getFullYear();
    const startMois = new Date(annee, mois - 1, 1);
    const endMois = new Date(annee, mois, 0, 23, 59, 59);
    const [communautes, familles] = await Promise.all([
        Promise.all(communautes_1.COMMUNAUTES_ZONES.map((z) => kpiPourZone(z, startMois, endMois, mois, annee))),
        (0, familleStats_1.queryFamillesStats)(),
    ]);
    const zonesOfficielles = [
        ...new Set(communautes_1.COMMUNAUTES_ZONES.flatMap((z) => (0, communautes_1.zoneValuesForOfficial)(z))),
    ];
    const autresMembres = await prisma_1.prisma.fidele.count({
        where: {
            zone: { not: null },
            NOT: { zone: { in: zonesOfficielles } },
        },
    });
    const sansZone = await prisma_1.prisma.fidele.count({
        where: { OR: [{ zone: null }, { zone: "" }] },
    });
    const totaux = communautes.reduce((acc, c) => ({
        totalMembres: acc.totalMembres + c.totalMembres,
        membresActifs: acc.membresActifs + c.membresActifs,
        cotisationsMoisFCFA: acc.cotisationsMoisFCFA + c.cotisationsMoisFCFA,
    }), { totalMembres: 0, membresActifs: 0, cotisationsMoisFCFA: 0 });
    return res.json({
        periode: { mois, annee },
        communautes,
        familles,
        autres: { zone: "AUTRES", totalMembres: autresMembres },
        sansZone: { totalMembres: sansZone },
        totaux,
    });
}
