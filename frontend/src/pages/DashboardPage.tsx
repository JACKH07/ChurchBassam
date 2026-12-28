import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Pencil,
  Play,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api, { ROLES_FINANCES, ROLES_PRESENCES, roleCan } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { formatDateFR, formatFCFA } from "@/lib/utils";
import { TreasurerDashboard } from "@/pages/dashboard/TreasurerDashboard";
import { CommunautesDashboardSection } from "@/pages/dashboard/CommunautesDashboardSection";
import { FidelesDashboardList } from "@/pages/dashboard/FidelesDashboardList";
import { KpiCard } from "@/pages/dashboard/KpiCard";
import { ImportExportPanel } from "@/pages/dashboard/ImportExportPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EMPTY_KPI,
  anniversaireJour,
  annoncesSlice,
  axiosMessage,
  greetingName,
  groupAnniversairesByMonth,
  monthLabelFr,
  parseFidelesStats,
  sortAnniversairesByDay,
  sparkFromSeries,
  type AnnonceRow,
  type AnniversaireRow,
  type BilanPayload,
  type PresenceSeriesRow,
  type SummaryPayload,
} from "@/pages/dashboard/adminDashboardData";

type PeriodKey = "12m" | "6m" | "3m";

function DashboardOverview() {
  const { user } = useAuth();
  const estTresorier = user?.role === "TRESORIER";
  const voirParCommunaute =
    user?.role === "SUPER_ADMIN" || user?.role === "PASTEUR";
  const peutVoirFinancesEglise = roleCan(user?.role, ROLES_FINANCES);
  const peutVoirPresences = roleCan(user?.role, ROLES_PRESENCES);

  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [series, setSeries] = useState<PresenceSeriesRow[]>([]);
  const [bilan, setBilan] = useState<BilanPayload | null>(null);
  const [anniversaires, setAnniversaires] = useState<AnniversaireRow[]>([]);
  const [annonces, setAnnonces] = useState<AnnonceRow[]>([]);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState<PeriodKey>("12m");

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
          warnings.push(m ? `Présences : ${m}` : "Historique des présences indisponible.");
          return null;
        })
      : Promise.resolve(null);

    const [rSummary, rStats, rSeries, rBilan] = await Promise.all([
      api.get("/dashboard/summary").catch((e) => {
        const m = axiosMessage(e);
        warnings.push(
          m
            ? `Résumé : ${m}`
            : "Résumé du tableau de bord indisponible (vérifiez le serveur / la base)."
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

  const parsed = useMemo(() => parseFidelesStats(stats), [stats]);

  const chartSeries = useMemo(() => {
    const n = period === "3m" ? 3 : period === "6m" ? 6 : 12;
    return series.slice(-n);
  }, [series, period]);

  if (estTresorier) {
    return <TreasurerDashboard />;
  }

  if (!initialLoadDone || !summary) {
    return (
      <div className="-mx-3 -mt-4 min-h-[50vh] bg-dash-bg px-3 py-8 sm:-mx-6 sm:px-6">
        <h2 className="text-3xl font-bold text-dash-ink">Dashboard</h2>
        <p className="mt-2 text-dash-muted">Chargement du tableau de bord…</p>
      </div>
    );
  }

  const k = summary.kpi;
  const name = greetingName(user?.email);
  const moisCourant = new Date().getMonth() + 1;
  const annivMois =
    groupAnniversairesByMonth(anniversaires).find(([m]) => m === moisCourant)?.[1] ??
    [];
  const annivSorted = sortAnniversairesByDay(annivMois).slice(0, 5);
  const totalZones = parsed.zoneData.reduce((s, z) => s + z.count, 0);
  const nonBaptPct =
    parsed.baptises + parsed.nonBaptises > 0
      ? Math.round(
          (parsed.nonBaptises / (parsed.baptises + parsed.nonBaptises)) * 1000
        ) / 10
      : 0;
  const prochainsEvenements = summary.prochainsEvenements ?? [];
  const sparkPresents = sparkFromSeries(series, "presents");
  const sparkCultes = sparkFromSeries(series, "cultes");

  const kpiOffrandes = peutVoirFinancesEglise
    ? formatFCFA(k.totalOffrandesMoisFCFA).replace(" FCFA", "")
    : String(parsed.totalAdultes);

  return (
    <div className="-mx-3 -mt-4 space-y-6 bg-dash-bg px-3 py-6 sm:-mx-6 sm:px-6 lg:space-y-8">
      {/* Header */}
      <header>
        <h2 className="text-3xl font-bold tracking-tight text-dash-ink sm:text-4xl">
          Dashboard
        </h2>
        <p className="mt-1 text-base sm:text-lg">
          <span className="font-medium text-dash-orange">
            Hi there{name ? `, ${name}` : ","}
          </span>
          <span className="text-dash-muted"> Great to see you again</span>
        </p>
      </header>

      {loadWarnings.length > 0 ? (
        <div
          className="flex flex-col gap-3 rounded-[16px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <p className="font-medium">
            Certaines données n’ont pas pu être chargées.
          </p>
          <ul className="list-inside list-disc space-y-1">
            {loadWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRefreshKey((x) => x + 1)}
            >
              Réessayer
            </Button>
          </div>
        </div>
      ) : null}

      {/* 4 KPI */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          value={k.totalMembresActifs}
          label="Membres actifs"
          spark={sparkPresents}
          sparkColor="#5B4FE9"
        />
        {peutVoirPresences ? (
          <KpiCard
            value={`${k.tauxPresenceMoyenMoisPct}%`}
            label="Présence moy. (mois)"
            spark={sparkCultes}
            sparkColor="#F0806A"
          />
        ) : (
          <KpiCard
            value={k.nbCultesMois ?? 0}
            label="Cultes (mois)"
            spark={sparkCultes}
            sparkColor="#F0806A"
          />
        )}
        <KpiCard
          value={kpiOffrandes}
          label={peutVoirFinancesEglise ? "Offrandes (mois) FCFA" : "Adultes (Temple)"}
          spark={sparkPresents}
          highlighted
        />
        <KpiCard
          value={k.evenementsAVenir}
          label="Événements à venir"
          spark={sparkCultes}
          sparkColor="#5B4FE9"
        />
      </section>

      {/* Graphique + Zones */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)] lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-dash-ink">Présences mensuelles</h3>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-sm text-dash-muted">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-dash-orange" />
                Présents
              </span>
              <label className="relative">
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as PeriodKey)}
                  className="appearance-none rounded-full bg-dash-violet px-4 py-1.5 pr-8 text-sm font-medium text-white outline-none"
                >
                  <option value="12m">12 mois</option>
                  <option value="6m">6 mois</option>
                  <option value="3m">3 mois</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white" />
              </label>
            </div>
          </div>
          <div className="h-64 sm:h-72">
            {peutVoirPresences && chartSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
                  <XAxis
                    dataKey="mois"
                    tick={{ fill: "#8B90A0", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#8B90A0", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(91,79,233,0.06)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "none",
                      boxShadow: "0 8px 24px rgba(26,29,38,0.12)",
                    }}
                  />
                  <Bar
                    dataKey="presents"
                    name="Présents"
                    fill="#5B4FE9"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-dash-muted">
                {peutVoirPresences
                  ? "Aucune donnée de présence pour la période."
                  : "Présences non disponibles pour votre rôle."}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-dash-orange text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="text-right">
              <p className="text-sm text-dash-muted">Total membres</p>
              <p className="text-2xl font-bold text-dash-ink">
                {totalZones || k.totalMembresActifs}
                <span className="ml-1 text-sm font-medium text-dash-muted">fidèles</span>
              </p>
            </div>
          </div>
          <ul className="flex-1 space-y-3">
            {parsed.zoneData.length === 0 ? (
              <li className="text-sm text-dash-muted">Aucune zone renseignée.</li>
            ) : (
              parsed.zoneData.slice(0, 6).map((z) => (
                <li
                  key={z.name}
                  className="flex items-center justify-between gap-2 border-b border-[#EEF0F5] pb-3 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-dash-ink">{z.name}</p>
                    <p className="text-xs text-dash-muted">Communauté</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-dash-orange/15 px-3 py-1 text-sm font-semibold text-dash-orange">
                    {z.count}
                  </span>
                </li>
              ))
            )}
          </ul>
          <Link
            to="/fideles"
            className="mt-4 text-center text-sm font-medium text-dash-muted hover:text-dash-violet"
          >
            Voir tout ⌄
          </Link>
        </div>
      </section>

      {/* Anniversaires (orange) + Événements / Annonces */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-[20px] bg-dash-orange p-5 text-white shadow-[0_8px_24px_rgba(240,128,106,0.35)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-dash-orange">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="text-right">
              <p className="text-sm text-white/80">Non baptisés</p>
              <p className="text-3xl font-bold">{nonBaptPct}%</p>
            </div>
          </div>
          <p className="mb-3 text-sm font-medium text-white/90">
            Anniversaires — {monthLabelFr(moisCourant)}
          </p>
          <ul className="flex-1 space-y-3">
            {annivSorted.length === 0 ? (
              <li className="text-sm text-white/75">Aucun anniversaire ce mois-ci.</li>
            ) : (
              annivSorted.map((a) => {
                const jour = anniversaireJour(a.dateNaissance);
                return (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 border-b border-white/20 pb-3 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{a.nomPrenoms}</p>
                      <p className="text-xs text-white/70">
                        {jour} {monthLabelFr(moisCourant)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-sm font-semibold">
                        {jour}
                      </span>
                      <ActionDots light />
                    </div>
                  </li>
                );
              })
            )}
          </ul>
          <Link
            to="/fideles"
            className="mt-4 text-center text-sm font-medium text-white/90 hover:text-white"
          >
            Voir tout ⌄
          </Link>
        </div>

        <div className="flex flex-col rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-dash-ink">Événements & annonces</h3>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-dash-orange/10 px-3 py-1 text-xs font-medium text-dash-orange">
                À venir
              </span>
              <span className="rounded-full bg-dash-violet/10 px-3 py-1 text-xs font-medium text-dash-violet">
                Récent
              </span>
            </div>
          </div>
          <ul className="flex-1 space-y-3">
            {prochainsEvenements.length === 0 && annonces.length === 0 ? (
              <li className="text-sm text-dash-muted">Aucun événement ni annonce.</li>
            ) : null}
            {prochainsEvenements.slice(0, 4).map((ev) => (
              <li
                key={`ev-${ev.id}`}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-[#EEF0F5] pb-3 last:border-0 sm:grid-cols-[1.2fr_1fr_auto_auto]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-dash-ink">{ev.titre}</p>
                  <p className="text-xs text-dash-muted">
                    {ev.lieu ? `Lieu : ${ev.lieu}` : "Activité"}
                  </p>
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="text-sm text-dash-muted">{formatDateFR(ev.dateDebut)}</p>
                  <Link to="/activites" className="text-xs font-medium text-dash-violet">
                    Voir détail
                  </Link>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-dash-teal">Actif</p>
                  <p className="text-[11px] text-dash-muted">Événement</p>
                </div>
                <ActionDots />
              </li>
            ))}
            {annonces.slice(0, 3).map((a) => (
              <li
                key={`an-${a.id}`}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-[#EEF0F5] pb-3 last:border-0 sm:grid-cols-[1.2fr_1fr_auto_auto]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-dash-ink">{a.titre}</p>
                  <p className="line-clamp-1 text-xs text-dash-muted">{a.contenu}</p>
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="text-sm text-dash-muted">{formatDateFR(a.createdAt)}</p>
                  <Link to="/annonces" className="text-xs font-medium text-dash-violet">
                    Last Modified
                  </Link>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-dash-orange">⚠ Annonce</p>
                  <p className="text-[11px] text-dash-muted">Publiée</p>
                </div>
                <ActionDots />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-center gap-4 text-sm font-medium text-dash-muted">
            <Link to="/activites" className="hover:text-dash-violet">
              Voir tout ⌄
            </Link>
          </div>
        </div>
      </section>

      {/* Mini résumé finances si visible */}
      {peutVoirFinancesEglise && bilan ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <MiniStat label="Recettes (mois)" value={formatFCFA(bilan.recettes.total)} />
          <MiniStat label="Dépenses (mois)" value={formatFCFA(bilan.depenses.total)} />
          <MiniStat label="Solde" value={formatFCFA(bilan.solde)} accent />
        </section>
      ) : null}

      {voirParCommunaute ? <CommunautesDashboardSection /> : null}

      <FidelesDashboardList />
    </div>
  );
}

/** Dashboard : onglets « Vue d'ensemble » et « Import / Export ». */
export function DashboardPage() {
  return (
    <Tabs defaultValue="apercu" className="space-y-4">
      <TabsList>
        <TabsTrigger value="apercu">Vue d’ensemble</TabsTrigger>
        <TabsTrigger value="fichiers">Import / Export</TabsTrigger>
      </TabsList>
      <TabsContent value="apercu">
        <DashboardOverview />
      </TabsContent>
      <TabsContent value="fichiers">
        <ImportExportPanel />
      </TabsContent>
    </Tabs>
  );
}

function ActionDots({ light = false }: { light?: boolean }) {
  const base = light
    ? "bg-white/20 text-white hover:bg-white/30"
    : "bg-[#F3F4F8] text-dash-muted";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <span className={`flex h-7 w-7 items-center justify-center rounded-full ${base} ${light ? "" : "text-dash-orange"}`}>
        <Pencil className="h-3.5 w-3.5" />
      </span>
      <span className={`flex h-7 w-7 items-center justify-center rounded-full ${base} ${light ? "" : "text-dash-violet"}`}>
        <Calendar className="h-3.5 w-3.5" />
      </span>
      <span className={`flex h-7 w-7 items-center justify-center rounded-full ${base} ${light ? "" : "text-dash-teal"}`}>
        <Play className="h-3.5 w-3.5" />
      </span>
    </div>
  );
}

function MiniStat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-[18px] px-5 py-4 shadow-[0_8px_24px_rgba(26,29,38,0.06)] ${
        accent ? "bg-dash-violet text-white" : "bg-white"
      }`}
    >
      <p className={`text-sm ${accent ? "text-white/80" : "text-dash-muted"}`}>{label}</p>
      <p className={`mt-1 text-xl font-bold ${accent ? "text-white" : "text-dash-ink"}`}>
        {value}
      </p>
    </div>
  );
}
