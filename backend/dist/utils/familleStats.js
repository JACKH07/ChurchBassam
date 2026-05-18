"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.queryFamillesStats = queryFamillesStats;
const client_1 = require("@prisma/client");
const prisma_1 = require("../prisma");
const communautes_1 = require("../constants/communautes");
function mapRows(rows) {
    return rows.map((f) => ({
        famille: f.famille,
        total: Number(f.total),
        actifs: Number(f.actifs),
        inactifs: Number(f.inactifs),
    }));
}
/** Statistiques par famille (adultes du Temple uniquement). */
async function queryFamillesStats(zoneOfficial) {
    try {
        if (zoneOfficial) {
            const values = (0, communautes_1.zoneValuesForOfficial)(zoneOfficial);
            const rows = await prisma_1.prisma.$queryRaw `
        SELECT
          famille,
          COUNT(*) AS total,
          SUM(CASE WHEN estActif = true THEN 1 ELSE 0 END) AS actifs,
          SUM(CASE WHEN estActif = false THEN 1 ELSE 0 END) AS inactifs
        FROM Fidele
        WHERE categorie = 'ADULTE'
          AND famille IS NOT NULL
          AND TRIM(famille) <> ''
          AND zone IN (${client_1.Prisma.join(values)})
        GROUP BY famille
        ORDER BY total DESC
      `;
            return mapRows(rows);
        }
        const rows = await prisma_1.prisma.$queryRaw `
      SELECT
        famille,
        COUNT(*) AS total,
        SUM(CASE WHEN estActif = true THEN 1 ELSE 0 END) AS actifs,
        SUM(CASE WHEN estActif = false THEN 1 ELSE 0 END) AS inactifs
      FROM Fidele
      WHERE categorie = 'ADULTE'
        AND famille IS NOT NULL
        AND TRIM(famille) <> ''
      GROUP BY famille
      ORDER BY total DESC
    `;
        return mapRows(rows);
    }
    catch {
        return [];
    }
}
