"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stats = stats;
exports.series12Mois = series12Mois;
const prisma_1 = require("../prisma");
/** Taux de présence : présences marquées présentes / (cultes × membres actifs) approximé par culte */
async function stats(req, res) {
    const mois = req.query.mois ? Number(req.query.mois) : new Date().getMonth() + 1;
    const annee = req.query.annee ? Number(req.query.annee) : new Date().getFullYear();
    const start = new Date(annee, mois - 1, 1);
    const end = new Date(annee, mois, 0, 23, 59, 59);
    const cultes = await prisma_1.prisma.culte.findMany({
        where: { date: { gte: start, lte: end } },
        select: { id: true, date: true, titre: true },
    });
    const culteIds = cultes.map((c) => c.id);
    const actifs = await prisma_1.prisma.fidele.count({ where: { estActif: true } });
    const presences = await prisma_1.prisma.presence.groupBy({
        by: ["culteId"],
        where: { culteId: { in: culteIds }, present: true },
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
async function series12Mois(_req, res) {
    const now = new Date();
    const series = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const start = new Date(d.getFullYear(), d.getMonth(), 1);
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
        const cultes = await prisma_1.prisma.culte.findMany({
            where: { date: { gte: start, lte: end } },
            select: { id: true },
        });
        const ids = cultes.map((c) => c.id);
        const count = await prisma_1.prisma.presence.count({
            where: { culteId: { in: ids }, present: true },
        });
        series.push({
            mois: start.toLocaleString("fr-FR", { month: "short" }),
            annee: start.getFullYear(),
            moisIndex: start.getMonth() + 1,
            presents: count,
            cultes: cultes.length,
        });
    }
    return res.json(series);
}
