import { useCallback, useEffect, useState } from "react";
import api, { ROLES_FINANCES, ROLES_PRESENCES, roleCan } from "@/api/client";
import { TreasurerDashboard } from "@/pages/dashboard/TreasurerDashboard";
import { CommunautesDashboardSection } from "@/pages/dashboard/CommunautesDashboardSection";
import {
  FamillesDashboardSection,
  type FamilleStatRow,
} from "@/pages/dashboard/FamillesDashboardSection";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateFR, formatFCFA } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";

const COLORS = ["#1B3A6B", "#D4A017", "#2E7D32", "#C62828", "#6A1B9A"];

function cleanLabel(value: string | null | undefined) {
  const v = (value ?? "").trim();
  if (!v) return "Non renseigné";
  return v.replace(/\s+/g, " ");
}

function shortLabel(value: string, max = 18) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

type AnniversaireRow = { id: number; nomPrenoms: string; dateNaissance: string };

function monthLabelFr(month: number) {
  return new Date(2000, month - 1, 1).toLocaleDateString("fr-FR", { month: "long" });
}

function monthTabLabel(month: number) {
  const label = new Date(2000, month - 1, 1).toLocaleDateString("fr-FR", { month: "short" });
  return label.charAt(0).toUpperCase() + label.slice(1).replace(/\.$/, "");
}

function anniversaireJour(dateNaissance: string): number {
  return new Date(dateNaissance).getDate();
}

function sortAnniversairesByDay(items: AnniversaireRow[]) {
  return [...items].sort(
    (a, b) => anniversaireJour(a.dateNaissance) - anniversaireJour(b.dateNaissance)
  );
}

function groupAnniversairesByMonth(items: AnniversaireRow[]) {
  const groups = new Map<number, AnniversaireRow[]>();
  for (const item of items) {
    const month = new Date(item.dateNaissance).getMonth() + 1;
    const list = groups.get(month) ?? [];
    list.push(item);
    groups.set(month, list);
  }
  return [...groups.entries()].sort(([a], [b]) => b - a);
}

type SummaryPayload = {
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
  prochainsEvenements: { id: number; titre: string; dateDebut: string; lieu?: string | null }[];
};

type PresenceStatsPayload = {
  nbCultes: number;
  tauxMoyenPct: number;
  parCulte: {
    culteId: number;
    date: string;
    titre: string;
    presents: number;
    taux: number;
  }[];
};

type BilanPayload = {
  recettes: { offrandes: number; dons: number; cotisations: number; total: number };
  depenses: { total: number };
  solde: number;
};

const EMPTY_KPI: SummaryPayload["kpi"] = {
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

function axiosMessage(err: unknown): string {
  const ax = err as { response?: { data?: { message?: string } }; message?: string };
  return ax.response?.data?.message ?? ax.message ?? "";
}

export function DashboardPage() {
  const { user } = useAuth();
  const estTresorier = user?.role === "TRESORIER";
  const voirParCommunaute =
    user?.role === "SUPER_ADMIN" || user?.role === "PASTEUR";
  const scopeZone = user?.communauteZone?.trim() ?? "";
  const peutVoirFinancesEglise = roleCan(user?.role, ROLES_FINANCES);
  const peutVoirPresences = roleCan(user?.role, ROLES_PRESENCES);
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [series, setSeries] = useState<{ mois: string; presents: number; cultes: number }[]>([]);
  const [, setPresenceMois] = useState<PresenceStatsPayload | null>(null);
  const [, setBilan] = useState<BilanPayload | null>(null);
  const [anniversaires, setAnniversaires] = useState<AnniversaireRow[]>([]);
  const [annonces, setAnnonces] = useState<
    { id: number; titre: string; contenu: string; createdAt: string }[]
  >([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadDashboard = useCallback(async () => {
    if (estTresorier) return;
    setInitialLoadDone(false);
    setLoadWarnings([]);

    const warnings: string[] = [];

    const financeReq = peutVoirFinancesEglise
      ? api.get<BilanPayload>("/finances/bilan").catch(() => null)
      : Promise.resolve(null);

    const presencesSeriesReq = peutVoirPresences
      ? api.get("/presences/series").catch((e) => {
          const m = axiosMessage(e);
          warnings.push(
            m ? `Présences : ${m}` : "Historique des présences indisponible."
          );
          return null;
        })
      : Promise.resolve(null);

    const presencesStatsReq = peutVoirPresences
      ? api.get("/presences/stats").catch((e) => {
          const m = axiosMessage(e);
          warnings.push(
            m ? `Présences du mois : ${m}` : "Détail des présences du mois indisponible."
          );
          return null;
        })
      : Promise.resolve(null);

    const [rSummary, rStats, rSeries, rPresenceMois, rBilan] = await Promise.all([
      api.get("/dashboard/summary").catch((e) => {
        const m = axiosMessage(e);
        warnings.push(
          m ? `Résumé : ${m}` : "Résumé du tableau de bord indisponible (vérifiez le serveur / la base)."
        );
        return null;
      }),
      api.get("/fideles/stats").catch((e) => {
        const m = axiosMessage(e);
        warnings.push(
          m ? `Statistiques fidèles : ${m}` : "Statistiques des fidèles indisponibles."
        );
        return null;
      }),
      presencesSeriesReq,
      presencesStatsReq,
      financeReq,
    ]);

    setSummary(rSummary?.data ?? { kpi: EMPTY_KPI, prochainsEvenements: [] });
    setStats(rStats?.data ?? {});
    const ser = rSeries?.data;
    setSeries(
      Array.isArray(ser)
        ? ser.map((row: { mois?: string; presents?: number; cultes?: number }) => ({
            mois: row.mois ?? "",
            presents: row.presents ?? 0,
            cultes: row.cultes ?? 0,
          }))
        : []
    );
    setPresenceMois(rPresenceMois?.data ?? null);
    setBilan(rBilan?.data ?? null);
    setLoadWarnings(warnings);
    setInitialLoadDone(true);

    Promise.allSettled([api.get("/fideles/anniversaires"), api.get("/annonces")]).then(
      (results) => {
        const [a0, a1] = results;
        if (a0.status === "fulfilled") setAnniversaires(a0.value.data);
        else setAnniversaires([]);
        if (a1.status === "fulfilled") setAnnonces(annoncesSlice(a1.value.data));
        else setAnnonces([]);
      }
    );
  }, [estTresorier, peutVoirFinancesEglise, peutVoirPresences]);

  useEffect(() => {
    if (estTresorier) return;
    void loadDashboard();
  }, [estTresorier, loadDashboard, refreshKey]);

  const statsSafe = stats ?? {};

  const genreData =
    (statsSafe.byGenre as { genre: string; count: number }[] | undefined)?.map((g) => ({
      name: g.genre === "M" ? "Hommes" : "Femmes",
      value: g.count,
    })) ?? [];

  const zoneData =
    (statsSafe.byZone as { zone: string | null; count: number }[] | undefined)?.map((z) => ({
      name: z.zone ?? "—",
      count: z.count,
    })) ?? [];

  const matRaw =
    (statsSafe.byStatutMatrimonial as { statut: string | null; count: number }[] | undefined) ??
    [];
  const matSorted = [...matRaw]
    .map((m) => ({ name: cleanLabel(m.statut), count: m.count }))
    .sort((a, b) => b.count - a.count);
  const topMat = matSorted.slice(0, 8);
  const otherMatCount = matSorted.slice(8).reduce((s, x) => s + x.count, 0);
  const matData = [
    ...topMat.map((m) => ({ ...m, shortName: shortLabel(m.name) })),
    ...(otherMatCount > 0 ? [{ name: "Autres", shortName: "Autres", count: otherMatCount }] : []),
  ];

  const baptData =
    (statsSafe.baptemes as { estBaptise: boolean; count: number }[] | undefined)?.map((b) => ({
      name: b.estBaptise ? "Baptisés" : "Non baptisés",
      value: b.count,
    })) ?? [];

  const topAct =
    (
      statsSafe.topActivitesReligieuses as
        | { activite: string | null; count: number }[]
        | undefined
    )
      ?.filter((a) => {
        const label = (a.activite ?? "").trim();
        return label.length > 0 && label !== "/";
      })
      .map((a) => ({
        name: shortLabel((a.activite ?? "").trim(), 24),
        count: a.count,
      })) ?? [];

  const professionData =
    (
      statsSafe.topProfessions as
        | { profession: string | null; count: number }[]
        | undefined
    )
      ?.filter((p) => (p.profession ?? "").trim())
      .map((p) => ({
        name: shortLabel(cleanLabel(p.profession), 22),
        count: p.count,
      }))
      .slice(0, 10) ?? [];

  const famillesStats =
    (statsSafe.byFamille as FamilleStatRow[] | undefined) ?? [];

  const categorieData = [
    { name: "Adultes (Temple)", value: (statsSafe.totalAdultes as number | undefined) ?? 0 },
    { name: "École du Dimanche", value: (statsSafe.totalEnfants as number | undefined) ?? 0 },
  ].filter((c) => c.value > 0);

  const classeData =
    (
      statsSafe.byClasseEcoleDimanche as
        | { classe: string | null; count: number }[]
        | undefined
    )
      ?.filter((c) => c.classe?.trim())
      .map((c) => ({
        name: shortLabel(cleanLabel(c.classe), 22),
        count: c.count,
      }))
      .slice(0, 12) ?? [];

  if (estTresorier) {
    return <TreasurerDashboard />;
  }

  if (!initialLoadDone || !summary) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-cma-navy">Tableau de bord</h2>
        <p className="text-muted-foreground">Chargement du tableau de bord…</p>
      </div>
    );
  }

  const k = summary.kpi;
  const totalAdultes = (statsSafe.totalAdultes as number | undefined) ?? 0;
  const totalEnfants = (statsSafe.totalEnfants as number | undefined) ?? 0;
  const totalOrphelins = (statsSafe.totalOrphelins as number | undefined) ?? 0;
  const prochainsEvenements = summary.prochainsEvenements ?? [];
  const statsChartKey = `${refreshKey}-${(statsSafe.totalMembres as number | undefined) ?? 0}`;
  const moisCourant = new Date().getMonth() + 1;
  const anniversairesParMois = groupAnniversairesByMonth(anniversaires);
  const anniversairesOnglets = [...anniversairesParMois].sort(([a], [b]) => a - b);
  const ongletAnniversairesDefaut = anniversairesOnglets.some(([m]) => m === moisCourant)
    ? String(moisCourant)
    : anniversairesOnglets.length > 0
      ? String(anniversairesOnglets[anniversairesOnglets.length - 1][0])
      : String(moisCourant);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-cma-navy">Tableau de bord</h2>
      </div>

      {loadWarnings.length > 0 ? (
        <div
          className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <p className="font-medium">
            Certaines données n’ont pas pu être chargées. Le tableau de bord affiche des valeurs à 0
            ou des graphiques vides pour ces parties.
          </p>
          <ul className="list-inside list-disc space-y-1 text-amber-900">
            {loadWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => setRefreshKey((k) => k + 1)}>
              Réessayer
            </Button>
          </div>
        </div>
      ) : null}

      {voirParCommunaute ? <CommunautesDashboardSection /> : null}

      <FamillesDashboardSection
        familles={famillesStats}
        description={
          scopeZone
            ? `Familles des adultes pour la communauté « ${scopeZone} ».`
            : "Toutes les familles renseignées pour les adultes du Temple."
        }
      />

      <div
        className={`grid gap-4 sm:grid-cols-2 ${peutVoirFinancesEglise ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}
      >
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Membres actifs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{k.totalMembresActifs}</p>
          </CardContent>
        </Card>
        {peutVoirPresences ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Présence moy. (mois)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-cma-navy">
                {k.tauxPresenceMoyenMoisPct}%
              </p>
            </CardContent>
          </Card>
        ) : estTresorier ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Cultes (mois)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-cma-navy">{k.nbCultesMois}</p>
            </CardContent>
          </Card>
        ) : null}
        {peutVoirFinancesEglise ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Offrandes (mois)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-cma-gold">
                {formatFCFA(k.totalOffrandesMoisFCFA)}
              </p>
            </CardContent>
          </Card>
        ) : null}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Événements à venir
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{k.evenementsAVenir}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Adultes (Temple)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{totalAdultes}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              École du Dimanche
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{totalEnfants}</p>
            <p className="text-xs text-muted-foreground">
              Orphelins : {totalOrphelins}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {peutVoirPresences ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Présences et cultes (12 derniers mois)</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="mois" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="presents"
                    stroke="#1B3A6B"
                    name="Présences"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cultes"
                    stroke="#D4A017"
                    name="Cultes"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Adultes / École du dimanche</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {categorieData.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune donnée par catégorie.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {categorieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Classes — école du dimanche</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {classeData.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune classe renseignée.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classeData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={70} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2E7D32" name="Enfants" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Répartition H / F</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={genreData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {genreData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Zones</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#1B3A6B" name="Membres" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Statut matrimonial</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {matData.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun statut matrimonial renseigné. Réimportez le fichier Excel ou complétez les fiches
                fidèles.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" key={`mat-${statsChartKey}`}>
                <BarChart data={matData} margin={{ top: 8, right: 8, left: 0, bottom: 48 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="shortName" interval={0} angle={-15} textAnchor="end" height={70} />
                  <YAxis allowDecimals={false} />
                  <Tooltip
                    formatter={(value) => [value, "Nombre"]}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.name ?? ""
                    }
                  />
                  <Bar dataKey="count" fill="#D4A017" minPointSize={4} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Baptisés</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={baptData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={70}
                  cx="50%"
                  cy="50%"
                >
                  {baptData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Activités religieuses (top)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {topAct.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune activité religieuse renseignée dans le fichier d’identification.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" key={`act-${statsChartKey}`}>
                <BarChart
                  data={topAct}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis dataKey="name" type="category" width={130} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1B3A6B" minPointSize={4} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {famillesStats.length === 0 ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Professions (top)</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              {professionData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" key={`pro-${statsChartKey}`}>
                  <BarChart data={professionData} margin={{ top: 8, right: 8, left: 0, bottom: 56 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6A1B9A" name="Membres" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Aucune profession renseignée dans le fichier d’identification.
                </p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Anniversaires de l&apos;année</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {anniversairesOnglets.length === 0 ? (
              <p className="text-muted-foreground">
                Aucun anniversaire depuis le début de l&apos;année.
              </p>
            ) : (
              <Tabs defaultValue={ongletAnniversairesDefaut} className="w-full">
                <TabsList className="mb-3 h-auto w-full justify-start gap-0.5 p-1">
                  {anniversairesOnglets.map(([month, items]) => (
                    <TabsTrigger key={month} value={String(month)} className="gap-1">
                      <span>{monthTabLabel(month)}</span>
                      <span className="rounded-full bg-cma-navy/10 px-1.5 py-0.5 text-[10px] font-semibold text-cma-navy">
                        {items.length}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
                {anniversairesOnglets.map(([month, items]) => {
                  const isPastMonth = month < moisCourant;
                  return (
                    <TabsContent key={month} value={String(month)} className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        {monthLabelFr(month)}
                        {isPastMonth ? " · mois passé" : month === moisCourant ? " · mois en cours" : ""}
                      </p>
                      {sortAnniversairesByDay(items).map((a) => {
                        const jour = anniversaireJour(a.dateNaissance);
                        return (
                          <div
                            key={a.id}
                            className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
                          >
                            <span
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cma-gold/25 text-sm font-bold text-cma-navy"
                              aria-hidden
                            >
                              {jour}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium leading-snug text-cma-navy">{a.nomPrenoms}</p>
                              <p className="text-xs text-muted-foreground">
                                {jour} {monthLabelFr(month)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </TabsContent>
                  );
                })}
              </Tabs>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Prochains événements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {prochainsEvenements.length === 0 ? (
              <p className="text-muted-foreground">Aucun événement à afficher.</p>
            ) : null}
            {prochainsEvenements.map((ev) => (
              <div key={ev.id} className="rounded-md border border-border p-3">
                <p className="font-medium text-cma-navy">{ev.titre}</p>
                <p className="text-muted-foreground">
                  {formatDateFR(ev.dateDebut)}
                  {ev.lieu ? ` · ${ev.lieu}` : ""}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Dernières annonces</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {annonces.map((a) => (
              <div key={a.id} className="rounded-md border border-border p-3">
                <p className="font-medium text-cma-navy">{a.titre}</p>
                <p className="line-clamp-2 text-muted-foreground">{a.contenu}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function annoncesSlice(data: unknown) {
  if (!Array.isArray(data)) return [];
  return data.slice(0, 3) as { id: number; titre: string; contenu: string; createdAt: string }[];
}
