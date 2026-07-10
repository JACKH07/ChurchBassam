/** Types et mapping des données admin pour le dashboard. */

export type AnniversaireRow = {
  id: number;
  nomPrenoms: string;
  dateNaissance: string;
};

export type SummaryPayload = {
  kpi: {
    totalMembresActifs: number;
    totalMembres?: number;
    membresInactifs?: number;
    nbCultesMois?: number;
    nbDepartements?: number;
    nbZones?: number;
    tauxPresenceMoyenMoisPct: number;
    totalOffrandesMoisFCFA: number;
    evenementsAVenir: number;
  };
  dernierCulte?: {
    id: number;
    titre: string;
    date: string;
    nbPresents: number | null;
  } | null;
  prochainsEvenements: {
    id: number;
    titre: string;
    dateDebut: string;
    lieu?: string | null;
  }[];
};

export type PresenceSeriesRow = {
  mois: string;
  presents: number;
  cultes: number;
};

export type BilanPayload = {
  recettes: { offrandes: number; dons: number; cotisations: number; total: number };
  depenses: { total: number };
  solde: number;
};

export type AnnonceRow = {
  id: number;
  titre: string;
  contenu: string;
  createdAt: string;
};

export type ZoneRow = { name: string; count: number };
export type GenreRow = { name: string; value: number };
export type BaptRow = { name: string; value: number };

export const EMPTY_KPI: SummaryPayload["kpi"] = {
  totalMembresActifs: 0,
  totalMembres: 0,
  membresInactifs: 0,
  nbCultesMois: 0,
  nbDepartements: 0,
  nbZones: 0,
  tauxPresenceMoyenMoisPct: 0,
  totalOffrandesMoisFCFA: 0,
  evenementsAVenir: 0,
};

export function cleanLabel(value: string | null | undefined) {
  const v = (value ?? "").trim();
  if (!v) return "Non renseigné";
  return v.replace(/\s+/g, " ");
}

export function shortLabel(value: string, max = 18) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function monthLabelFr(month: number) {
  return new Date(2000, month - 1, 1).toLocaleDateString("fr-FR", { month: "long" });
}

export function monthTabLabel(month: number) {
  const label = new Date(2000, month - 1, 1).toLocaleDateString("fr-FR", { month: "short" });
  return label.charAt(0).toUpperCase() + label.slice(1).replace(/\.$/, "");
}

export function anniversaireJour(dateNaissance: string): number {
  return new Date(dateNaissance).getDate();
}

export function sortAnniversairesByDay(items: AnniversaireRow[]) {
  return [...items].sort(
    (a, b) => anniversaireJour(a.dateNaissance) - anniversaireJour(b.dateNaissance)
  );
}

export function groupAnniversairesByMonth(items: AnniversaireRow[]) {
  const groups = new Map<number, AnniversaireRow[]>();
  for (const item of items) {
    const month = new Date(item.dateNaissance).getMonth() + 1;
    const list = groups.get(month) ?? [];
    list.push(item);
    groups.set(month, list);
  }
  return [...groups.entries()].sort(([a], [b]) => b - a);
}

export function greetingName(email: string | undefined) {
  if (!email) return "";
  const local = email.split("@")[0] ?? "";
  const part = local.split(/[._-]/)[0] ?? local;
  if (!part) return "";
  return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
}

/** Mini série pour sparklines à partir des présences mensuelles. */
export function sparkFromSeries(
  series: PresenceSeriesRow[],
  key: "presents" | "cultes"
): number[] {
  if (series.length === 0) return [2, 4, 3, 6, 5, 7, 4];
  return series.map((s) => s[key]);
}

export function parseFidelesStats(stats: Record<string, unknown> | null) {
  const s = stats ?? {};
  const genreData: GenreRow[] =
    (s.byGenre as { genre: string; count: number }[] | undefined)?.map((g) => ({
      name: g.genre === "M" ? "Hommes" : "Femmes",
      value: g.count,
    })) ?? [];

  const zoneData: ZoneRow[] =
    (s.byZone as { zone: string | null; count: number }[] | undefined)?.map((z) => ({
      name: z.zone ?? "—",
      count: z.count,
    })) ?? [];

  const baptData: BaptRow[] =
    (s.baptemes as { estBaptise: boolean; count: number }[] | undefined)?.map((b) => ({
      name: b.estBaptise ? "Baptisés" : "Non baptisés",
      value: b.count,
    })) ?? [];

  const nonBaptises = baptData.find((b) => b.name === "Non baptisés")?.value ?? 0;
  const baptises = baptData.find((b) => b.name === "Baptisés")?.value ?? 0;

  return {
    genreData,
    zoneData,
    baptData,
    baptises,
    nonBaptises,
    totalAdultes: (s.totalAdultes as number | undefined) ?? 0,
    totalEnfants: (s.totalEnfants as number | undefined) ?? 0,
    totalOrphelins: (s.totalOrphelins as number | undefined) ?? 0,
    totalMembres: (s.totalMembres as number | undefined) ?? 0,
    byFamille: s.byFamille,
  };
}

export function annoncesSlice(data: unknown): AnnonceRow[] {
  if (!Array.isArray(data)) return [];
  return data.slice(0, 5) as AnnonceRow[];
}

export function axiosMessage(err: unknown): string {
  const ax = err as { response?: { data?: { message?: string } }; message?: string };
  return ax.response?.data?.message ?? ax.message ?? "";
}
