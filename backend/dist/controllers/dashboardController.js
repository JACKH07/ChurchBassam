"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summary = summary;
const prisma_1 = require("../prisma");
const client_1 = require("@prisma/client");
async function summary(_req, res) {
    const now = new Date();
    const startMois = new Date(now.getFullYear(), now.getMonth(), 1);
    const endMois = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const actifs = await prisma_1.prisma.fidele.count({ where: { estActif: true } });
    const cultesMois = await prisma_1.prisma.culte.findMany({
        where: { date: { gte: startMois, lte: endMois } },
        select: { id: true },
    });
    const ids = cultesMois.map((c) => c.id);
    const membresActifs = actifs;
    const presents = await prisma_1.prisma.presence.count({
        where: { culteId: { in: ids }, present: true },
    });
    const denom = membresActifs * Math.max(cultesMois.length, 1);
    const tauxPresenceMois = denom > 0 ? Math.round((presents / denom) * 1000) / 10 : 0;
    const offrandesMois = await prisma_1.prisma.offrande.aggregate({
        where: { culte: { date: { gte: startMois, lte: endMois } } },
        _sum: { montant: true },
    });
    const evenements = await prisma_1.prisma.activite.findMany({
        where: {
            dateDebut: { gte: now },
            statut: { in: [client_1.StatutActivite.PLANIFIE, client_1.StatutActivite.EN_COURS] },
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
