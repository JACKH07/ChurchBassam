import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import {
  type CommunauteZone,
  zoneValuesForOfficial,
} from "../constants/communautes";

export type FamilleStatRow = {
  famille: string;
  total: number;
  actifs: number;
  inactifs: number;
};

function mapRows(
  rows: { famille: string; total: bigint; actifs: bigint; inactifs: bigint }[]
): FamilleStatRow[] {
  return rows.map((f) => ({
    famille: f.famille,
    total: Number(f.total),
    actifs: Number(f.actifs),
    inactifs: Number(f.inactifs),
  }));
}

/** Statistiques par famille (adultes du Temple uniquement). */
export async function queryFamillesStats(
  zoneOfficial?: CommunauteZone
): Promise<FamilleStatRow[]> {
  try {
    if (zoneOfficial) {
      const values = zoneValuesForOfficial(zoneOfficial);
      const rows = await prisma.$queryRaw<
        { famille: string; total: bigint; actifs: bigint; inactifs: bigint }[]
      >`
        SELECT
          famille,
          COUNT(*) AS total,
          SUM(CASE WHEN estActif = true THEN 1 ELSE 0 END) AS actifs,
          SUM(CASE WHEN estActif = false THEN 1 ELSE 0 END) AS inactifs
        FROM Fidele
        WHERE categorie = 'ADULTE'
          AND famille IS NOT NULL
          AND TRIM(famille) <> ''
          AND zone IN (${Prisma.join(values)})
        GROUP BY famille
        ORDER BY total DESC
      `;
      return mapRows(rows);
    }

    const rows = await prisma.$queryRaw<
      { famille: string; total: bigint; actifs: bigint; inactifs: bigint }[]
    >`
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
  } catch {
    return [];
  }
}
