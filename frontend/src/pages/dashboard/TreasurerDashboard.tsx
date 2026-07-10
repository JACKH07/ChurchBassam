import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  MoreHorizontal,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { formatDateFR, formatFCFA } from "@/lib/utils";
import { culteTypeLabel, type CulteListRow } from "@/lib/cultes";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const COLORS = {
  violet: "#5B4FE9",
  coral: "#F0806A",
};

const PIE_COLORS = [COLORS.violet, COLORS.coral];
const GEN_COLORS = [COLORS.violet, COLORS.coral];

type BilanPayload = {
  periode?: { mois: number; annee: number };
  recettes: { offrandes: number; dons: number; cotisations: number; total: number };
  depenses: number;
  solde: number;
};

type OffParCulteRow = {
  culte: { id: number; titre: string; date: string };
  totalOffrandes: number;
  nbOffrandes: number;
};

type CotisationRow = {
  montant: number;
  statut: string;
  mois: number;
  annee: number;
};

function axiosMessage(err: unknown): string {
  const ax = err as { response?: { data?: { message?: string } }; message?: string };
  return ax.response?.data?.message ?? ax.message ?? "";
}

function pct(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function MiniBars({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className="mt-4 flex h-10 items-end gap-1">
      {values.map((v, i) => (
        <div
          key={i}
          className="flex-1 rounded-t-sm"
          style={{
            height: `${Math.max(8, (v / max) * 100)}%`,
            backgroundColor: color,
            opacity: 0.55 + (i / Math.max(values.length, 1)) * 0.45,
          }}
        />
      ))}
    </div>
  );
}

function CardMenu() {
  return (
    <button
      type="button"
      className="rounded-md p-1 text-dash-muted hover:bg-[#F3F4F8]"
      aria-label="Options"
    >
      <MoreHorizontal className="h-4 w-4" />
    </button>
  );
}

type Props = { embedded?: boolean };

export function TreasurerDashboard({ embedded = false }: Props) {
  const [bilan, setBilan] = useState<BilanPayload | null>(null);
  const [offParCulte, setOffParCulte] = useState<OffParCulteRow[]>([]);
  const [cultes, setCultes] = useState<CulteListRow[]>([]);
  const [cotisations, setCotisations] = useState<CotisationRow[]>([]);
  const [dons, setDons] = useState<{ montant: number }[]>([]);
  const [depenses, setDepenses] = useState<{ montant: number; categorie: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const w: string[] = [];
    const [b, o, cultesRes, c, d, de] = await Promise.all([
      api.get<BilanPayload>("/finances/bilan").catch((e) => {
        w.push(axiosMessage(e) || "Bilan indisponible");
        return null;
      }),
      api.get<{ data: OffParCulteRow[] }>("/finances/offrandes-par-culte").catch((e) => {
        w.push(axiosMessage(e) || "Offrandes par culte indisponibles");
        return null;
      }),
      api.get<{ data: CulteListRow[] }>("/cultes", { params: { page: 1, limit: 100 } }).catch((e) => {
        w.push(axiosMessage(e) || "Liste des cultes indisponible");
        return null;
      }),
      api.get<CotisationRow[]>("/finances/cotisations").catch((e) => {
        w.push(axiosMessage(e) || "Cotisations indisponibles");
        return null;
      }),
      api.get<{ montant: number }[]>("/finances/dons").catch((e) => {
        w.push(axiosMessage(e) || "Dons indisponibles");
        return null;
      }),
      api.get<{ montant: number; categorie: string }[]>("/finances/depenses").catch((e) => {
        w.push(axiosMessage(e) || "Dépenses indisponibles");
        return null;
      }),
    ]);
    setBilan(b?.data ?? null);
    setOffParCulte(o?.data?.data ?? []);
    setCultes(cultesRes?.data?.data ?? []);
    setCotisations(c?.data ?? []);
    setDons(d?.data ?? []);
    setDepenses(de?.data ?? []);
    setWarnings(w);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const recettes = bilan?.recettes ?? {
    offrandes: 0,
    dons: 0,
    cotisations: 0,
    total: 0,
  };
  const depensesTotal = typeof bilan?.depenses === "number" ? bilan.depenses : 0;
  const solde = bilan?.solde ?? 0;
  const moisCourant = bilan?.periode?.mois ?? new Date().getMonth() + 1;
  const anneeCourante = bilan?.periode?.annee ?? new Date().getFullYear();

  const cotisationsMois = useMemo(
    () =>
      cotisations.filter((c) => c.mois === moisCourant && c.annee === anneeCourante),
    [cotisations, moisCourant, anneeCourante]
  );

  const cotPayees = cotisationsMois.filter((c) => c.statut === "PAYE");
  const cotEnAttente = cotisationsMois.filter((c) => c.statut === "EN_ATTENTE");
  const cotRetard = cotisationsMois.filter((c) => c.statut === "RETARD");

  const tauxCouverture = pct(recettes.total, recettes.total + depensesTotal);
  const partDons = pct(recettes.dons, Math.max(recettes.total, 1));
  const moyenneOffrande =
    offParCulte.length > 0
      ? Math.round(recettes.offrandes / offParCulte.length)
      : recettes.offrandes;

  const sparkOff = offParCulte.slice(-8).map((r) => r.totalOffrandes);
  const sparkDons = dons.slice(-8).map((d) => d.montant);
  const sparkCot = cotPayees.slice(-8).map((c) => c.montant);
  const fillSpark = (arr: number[], fallback: number) =>
    arr.length >= 3 ? arr : [fallback * 0.4, fallback * 0.7, fallback, fallback * 0.85, fallback * 1.1];

  const recettesPie = [
    { name: "Offrandes", value: recettes.offrandes },
    { name: "Dons", value: recettes.dons },
    { name: "Cotisations", value: recettes.cotisations },
  ].filter((x) => x.value > 0);

  const deviceLike = [
    {
      name: "Offrandes",
      pct: pct(recettes.offrandes, Math.max(recettes.total, 1)),
      amount: recettes.offrandes,
      color: COLORS.violet,
    },
    {
      name: "Dons",
      pct: pct(recettes.dons, Math.max(recettes.total, 1)),
      amount: recettes.dons,
      color: COLORS.coral,
    },
    {
      name: "Cotisations",
      pct: pct(recettes.cotisations, Math.max(recettes.total, 1)),
      amount: recettes.cotisations,
      color: "rgba(91, 79, 233, 0.55)",
    },
  ];

  const depensesParCategorie = Object.entries(
    depenses.reduce<Record<string, number>>((acc, d) => {
      const cat = d.categorie?.trim() || "Autre";
      acc[cat] = (acc[cat] ?? 0) + d.montant;
      return acc;
    }, {})
  )
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);

  const radarData = (depensesParCategorie.length > 0
    ? depensesParCategorie.slice(0, 6)
    : [
        { name: "Offrandes", total: recettes.offrandes },
        { name: "Dons", total: recettes.dons },
        { name: "Cotisations", total: recettes.cotisations },
        { name: "Dépenses", total: depensesTotal },
        { name: "Solde", total: Math.abs(solde) },
        { name: "Cultes", total: offParCulte.length * 1000 },
      ]
  ).map((d) => ({ subject: d.name.slice(0, 12), value: d.total }));

  const areaData = offParCulte.map((r, i) => ({
    name: formatDateFR(r.culte.date).slice(0, 5) || `C${i + 1}`,
    total: r.totalOffrandes,
  }));

  const depenseParCulte =
    offParCulte.length > 0 ? depensesTotal / offParCulte.length : depensesTotal;

  const biDirData = (offParCulte.length > 0 ? offParCulte : [{ culte: { titre: "—" }, totalOffrandes: 0 }])
    .slice(0, 12)
    .map((r, i) => ({
      idx: String(i + 1),
      recettes: r.totalOffrandes,
      depenses: -Math.round(depenseParCulte),
    }));

  const groupedData = [
    {
      groupe: "Recettes",
      Offrandes: recettes.offrandes,
      Dons: recettes.dons,
      Cotisations: recettes.cotisations,
      "En attente": cotEnAttente.reduce((s, c) => s + c.montant, 0),
      Retard: cotRetard.reduce((s, c) => s + c.montant, 0),
    },
    {
      groupe: "Sorties",
      Offrandes: depensesParCategorie[0]?.total ?? 0,
      Dons: depensesParCategorie[1]?.total ?? 0,
      Cotisations: depensesParCategorie[2]?.total ?? 0,
      "En attente": depensesParCategorie[3]?.total ?? 0,
      Retard: depensesParCategorie[4]?.total ?? depensesTotal,
    },
  ];

  const periodeLabel = bilan?.periode
    ? `${String(bilan.periode.mois).padStart(2, "0")}/${bilan.periode.annee}`
    : "mois en cours";

  const soldeTrend =
    recettes.total > 0 ? pct(solde, recettes.total) : solde >= 0 ? 0 : -100;

  if (loading) {
    return (
      <div className={embedded ? "py-6" : "-mx-3 -mt-4 bg-dash-bg px-3 py-8 sm:-mx-6 sm:px-6"}>
        <h2 className="text-3xl font-bold text-dash-ink">Finances</h2>
        <p className="mt-2 text-dash-muted">Chargement…</p>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? "space-y-6"
          : "-mx-3 -mt-4 space-y-6 bg-dash-bg px-3 py-6 sm:-mx-6 sm:px-6 lg:space-y-8"
      }
    >
      {!embedded ? (
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-dash-ink sm:text-4xl">
              Finances
            </h2>
            <p className="mt-1 text-dash-muted">
              Tableau de bord trésorerie — période {periodeLabel}
            </p>
          </div>
          <Button
            className="rounded-full bg-dash-violet text-white hover:bg-dash-violet/90"
            asChild
          >
            <Link to="/finances">Ouvrir Finances →</Link>
          </Button>
        </header>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-dash-muted">Vue d&apos;ensemble — {periodeLabel}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRefreshKey((k) => k + 1)}
          >
            Actualiser
          </Button>
        </div>
      )}

      {warnings.length > 0 ? (
        <div
          className="flex flex-col gap-3 rounded-[16px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <p className="font-medium">Certaines données financières n&apos;ont pas pu être chargées.</p>
          <ul className="list-inside list-disc">
            {warnings.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" onClick={() => setRefreshKey((k) => k + 1)}>
            Réessayer
          </Button>
        </div>
      ) : null}

      {/* Rangée 1 — KPI + répartition */}
      <section className="grid gap-4 lg:grid-cols-12">
        <MetricMini
          className="lg:col-span-2"
          title="Couverture"
          value={`${tauxCouverture}%`}
          delta={tauxCouverture >= 50 ? tauxCouverture - 50 : tauxCouverture - 50}
          color={COLORS.violet}
          bars={fillSpark(sparkOff, recettes.offrandes || 1)}
        />
        <MetricMini
          className="lg:col-span-2"
          title="Part des dons"
          value={`${partDons}%`}
          delta={partDons}
          color={COLORS.coral}
          bars={fillSpark(sparkDons, recettes.dons || 1)}
        />
        <MetricMini
          className="lg:col-span-2"
          title="Moy. offrande / culte"
          value={formatFCFA(moyenneOffrande).replace(" FCFA", "")}
          delta={offParCulte.length}
          deltaSuffix=" cultes"
          color={COLORS.violet}
          bars={fillSpark(sparkCot.length ? sparkCot : sparkOff, moyenneOffrande || 1)}
          positiveForce
        />

        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)] lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-dash-ink">Répartition des recettes</h3>
            <CardMenu />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {deviceLike.map((d) => (
              <div key={d.name}>
                <p className="text-sm text-dash-muted">{d.name}</p>
                <p className="text-2xl font-bold text-dash-ink">{d.pct}%</p>
                <p className="text-sm font-medium text-dash-muted">
                  {formatFCFA(d.amount)}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-[#EEF0F5]">
            {deviceLike.map((d) =>
              d.pct > 0 ? (
                <div
                  key={d.name}
                  style={{ width: `${d.pct}%`, backgroundColor: d.color }}
                  title={`${d.name}: ${d.pct}%`}
                />
              ) : null
            )}
          </div>
        </div>
      </section>

      {/* Rangée 2 — Donut / Radar / Area */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-dash-ink">Recettes</h3>
            <CardMenu />
          </div>
          <div className="h-56">
            {recettesPie.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={recettesPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {recettesPie.map((_, i) => (
                      <Cell
                        key={i}
                        fill={PIE_COLORS[i % PIE_COLORS.length]}
                        fillOpacity={i >= 2 ? 0.55 : 1}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    formatter={(value) => (
                      <span className="text-xs text-dash-muted">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-dash-ink">
              {depensesParCategorie.length > 0 ? "Dépenses par catégorie" : "Profil financier"}
            </h3>
            <CardMenu />
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid stroke="#E8EAF0" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: "#8B90A0", fontSize: 11 }} />
                <PolarRadiusAxis tick={false} axisLine={false} />
                <Radar
                  dataKey="value"
                  stroke={COLORS.violet}
                  fill={COLORS.violet}
                  fillOpacity={0.35}
                />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="relative z-10 mb-1 flex items-start justify-between gap-2">
            <div>
              <p className="text-sm text-dash-muted">Solde du mois</p>
              <p className="text-3xl font-bold text-dash-ink">{formatFCFA(solde)}</p>
            </div>
            <span
              className={`flex items-center gap-1 text-sm font-semibold ${
                soldeTrend >= 0 ? "text-emerald-500" : "text-red-500"
              }`}
            >
              {soldeTrend >= 0 ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : (
                <ArrowDownRight className="h-4 w-4" />
              )}
              {soldeTrend >= 0 ? "+" : ""}
              {soldeTrend}%
            </span>
          </div>
          <p className="relative z-10 text-xs text-dash-muted">
            Recettes {formatFCFA(recettes.total)} · Dépenses {formatFCFA(depensesTotal)}
          </p>
          <div className="mt-2 h-40">
            {areaData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={areaData}>
                  <defs>
                    <linearGradient id="soldeArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.coral} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={COLORS.coral} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke={COLORS.coral}
                    strokeWidth={2.5}
                    fill="url(#soldeArea)"
                    name="Offrandes"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* Rangée 3 — Bi-dir + Grouped */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-dash-ink">Offrandes vs dépenses (par culte)</h3>
            <CardMenu />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={biDirData} stackOffset="sign">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
                <XAxis dataKey="idx" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
                <YAxis
                  tick={{ fill: "#8B90A0", fontSize: 11 }}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <ReferenceLine y={0} stroke="#CFD4DE" />
                <Tooltip
                  formatter={(v: number, name: string) => [
                    formatFCFA(Math.abs(v)),
                    name === "recettes" ? "Offrandes" : "Dépenses (réparties)",
                  ]}
                />
                <Bar dataKey="recettes" fill={COLORS.violet} radius={[4, 4, 0, 0]} />
                <Bar dataKey="depenses" fill={COLORS.coral} radius={[0, 0, 4, 4]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-dash-ink">Recettes & sorties</h3>
            <CardMenu />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
                <XAxis dataKey="groupe" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
                <YAxis
                  tick={{ fill: "#8B90A0", fontSize: 11 }}
                  axisLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
                <Legend
                  iconType="circle"
                  formatter={(value) => (
                    <span className="text-xs text-dash-muted">{value}</span>
                  )}
                />
                {(["Offrandes", "Dons", "Cotisations", "En attente", "Retard"] as const).map(
                  (key, i) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      fill={GEN_COLORS[i % GEN_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                  )
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Liste cultes */}
      {!embedded ? (
        <div className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-dash-ink">Liste des cultes</h3>
            <Button variant="outline" size="sm" className="rounded-full" asChild>
              <Link to="/cultes">Gérer les cultes →</Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Titre</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Offrandes</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cultes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-dash-muted">
                      Aucun culte enregistré.{" "}
                      <Link to="/cultes" className="text-dash-violet underline">
                        Créer un culte
                      </Link>
                      .
                    </TableCell>
                  </TableRow>
                ) : (
                  cultes.slice(0, 12).map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="whitespace-nowrap">{formatDateFR(c.date)}</TableCell>
                      <TableCell className="font-medium text-dash-ink">{c.titre}</TableCell>
                      <TableCell>{culteTypeLabel(c.type)}</TableCell>
                      <TableCell>{formatFCFA(c.totalOffrandes ?? 0)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" className="rounded-full" asChild>
                          <Link to={`/cultes/${c.id}`}>Offrandes</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MetricMini({
  title,
  value,
  delta,
  deltaSuffix = "%",
  color,
  bars,
  className,
  positiveForce,
}: {
  title: string;
  value: string;
  delta: number;
  deltaSuffix?: string;
  color: string;
  bars: number[];
  className?: string;
  positiveForce?: boolean;
}) {
  const up = positiveForce || delta >= 0;
  return (
    <div
      className={`rounded-[20px] bg-white p-4 shadow-[0_8px_24px_rgba(26,29,38,0.06)] ${className ?? ""}`}
    >
      <div className="flex items-start justify-between gap-1">
        <p className="text-sm text-dash-muted">{title}</p>
        <CardMenu />
      </div>
      <p className="mt-1 text-3xl font-bold text-dash-ink">{value}</p>
      <p
        className={`mt-1 flex items-center gap-0.5 text-xs font-semibold ${
          up ? "text-emerald-500" : "text-red-500"
        }`}
      >
        {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
        {up && delta > 0 ? "+" : ""}
        {typeof delta === "number" ? Math.round(delta * 10) / 10 : delta}
        {deltaSuffix}
      </p>
      <MiniBars values={bars} color={color} />
    </div>
  );
}

function EmptyChart() {
  return (
    <p className="flex h-full items-center justify-center text-sm text-dash-muted">
      Aucune donnée sur la période.
    </p>
  );
}
