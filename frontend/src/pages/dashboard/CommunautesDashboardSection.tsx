import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "@/api/client";
import { formatFCFA } from "@/lib/utils";

export type CommunauteKpi = {
  zone: string;
  totalMembres: number;
  membresActifs: number;
  membresInactifs: number;
  adultes: number;
  enfants: number;
  orphelins: number;
  hommes: number;
  femmes: number;
  tauxPresenceMoisPct: number;
  cotisationsMoisFCFA: number;
  nbCultesMois: number;
  nbFamilles?: number;
};

type ParCommunautePayload = {
  periode: { mois: number; annee: number };
  communautes: CommunauteKpi[];
  autres: { zone: string; totalMembres: number };
  sansZone: { totalMembres: number };
  totaux: {
    totalMembres: number;
    membresActifs: number;
    cotisationsMoisFCFA: number;
  };
};

const CHART_VIOLET = "#5B4FE9";
const CHART_CORAL = "#F0806A";
const ZONE_COLORS = [CHART_VIOLET, CHART_CORAL, CHART_VIOLET];
const HF_COLORS = [CHART_VIOLET, CHART_CORAL];

function periodeLabel(mois: number, annee: number) {
  return `${String(mois).padStart(2, "0")}/${annee}`;
}

function shortZone(zone: string) {
  if (zone === "GRAND BASSAM") return "Bassam";
  return zone.charAt(0) + zone.slice(1).toLowerCase();
}

export function CommunautesDashboardSection() {
  const [data, setData] = useState<ParCommunautePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .get<ParCommunautePayload>("/dashboard/par-communaute")
      .then((r) => {
        setData(r.data);
        setError(null);
      })
      .catch(() => {
        setData(null);
        setError("Impossible de charger les statistiques par communauté.");
      })
      .finally(() => setLoading(false));
  }, []);

  const chartMembres = useMemo(
    () =>
      (data?.communautes ?? []).map((c) => ({
        name: shortZone(c.zone),
        zone: c.zone,
        Membres: c.totalMembres,
        Actifs: c.membresActifs,
        Inactifs: c.membresInactifs,
      })),
    [data]
  );

  const chartCategories = useMemo(
    () =>
      (data?.communautes ?? []).map((c) => ({
        name: shortZone(c.zone),
        Adultes: c.adultes,
        "École du dimanche": c.enfants,
        Orphelins: c.orphelins,
      })),
    [data]
  );

  const chartPresence = useMemo(
    () =>
      (data?.communautes ?? []).map((c) => ({
        name: shortZone(c.zone),
        "Présence %": c.tauxPresenceMoisPct,
        Cultes: c.nbCultesMois,
      })),
    [data]
  );

  const chartCotisations = useMemo(
    () =>
      (data?.communautes ?? []).map((c) => ({
        name: shortZone(c.zone),
        Cotisations: c.cotisationsMoisFCFA,
      })),
    [data]
  );

  const pieGenre = useMemo(() => {
    const h = (data?.communautes ?? []).reduce((s, c) => s + c.hommes, 0);
    const f = (data?.communautes ?? []).reduce((s, c) => s + c.femmes, 0);
    return [
      { name: "Hommes", value: h },
      { name: "Femmes", value: f },
    ].filter((x) => x.value > 0);
  }, [data]);

  if (loading) {
    return (
      <p className="text-sm text-dash-muted">Chargement du dashboard communautés…</p>
    );
  }

  if (error || !data) {
    return (
      <p className="rounded-[16px] border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {error ?? "Données indisponibles."}
      </p>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-dash-ink">Vue par communauté</h3>
        <p className="text-sm text-dash-muted">
          Dashboard graphique — CMA Grand-Bassam (période :{" "}
          {periodeLabel(data.periode.mois, data.periode.annee)}).
        </p>
      </div>

      {/* Mini cartes par zone */}
      <div className="grid gap-3 sm:grid-cols-3">
        {data.communautes.map((c, i) => (
          <div
            key={c.zone}
            className="rounded-[16px] border-l-4 bg-white px-4 py-3 shadow-[0_6px_18px_rgba(26,29,38,0.05)]"
            style={{ borderLeftColor: ZONE_COLORS[i % ZONE_COLORS.length] }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-dash-muted">
              {c.zone}
            </p>
            <p className="mt-1 text-2xl font-bold text-dash-ink">{c.totalMembres}</p>
            <p className="text-xs text-dash-muted">
              <span className="font-semibold text-emerald-600">{c.membresActifs}</span> actifs
              {" · "}
              {c.hommes}H / {c.femmes}F
            </p>
          </div>
        ))}
      </div>

      {/* Graphiques rangée 1 */}
      <ChartCard title="Membres & actifs par communauté">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartMembres} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
            <XAxis dataKey="name" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "#8B90A0", fontSize: 12 }}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: "none",
                boxShadow: "0 8px 24px rgba(26,29,38,0.12)",
              }}
            />
            <Legend iconType="circle" />
            <Bar dataKey="Membres" fill={CHART_VIOLET} radius={[8, 8, 0, 0]} maxBarSize={36} />
            <Bar dataKey="Actifs" fill={CHART_CORAL} radius={[8, 8, 0, 0]} maxBarSize={36} />
            <Bar
              dataKey="Inactifs"
              fill={CHART_VIOLET}
              fillOpacity={0.4}
              radius={[8, 8, 0, 0]}
              maxBarSize={36}
            />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Graphiques rangée 2 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Adultes / École du dimanche / Orphelins">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartCategories} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
              <XAxis dataKey="name" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#8B90A0", fontSize: 12 }}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "none",
                  boxShadow: "0 8px 24px rgba(26,29,38,0.12)",
                }}
              />
              <Legend iconType="circle" />
              <Bar dataKey="Adultes" fill={CHART_VIOLET} radius={[6, 6, 0, 0]} maxBarSize={28} />
              <Bar
                dataKey="École du dimanche"
                fill={CHART_CORAL}
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="Orphelins"
                fill={CHART_VIOLET}
                fillOpacity={0.45}
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Hommes / Femmes (global)">
          {pieGenre.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieGenre}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  outerRadius={80}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {pieGenre.map((_, i) => (
                    <Cell key={i} fill={HF_COLORS[i % HF_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  formatter={(v) => <span className="text-xs text-dash-muted">{v}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Graphiques rangée 3 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Présence moyenne & cultes (mois)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartPresence} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
              <XAxis dataKey="name" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "none",
                  boxShadow: "0 8px 24px rgba(26,29,38,0.12)",
                }}
              />
              <Legend iconType="circle" />
              <Bar
                dataKey="Présence %"
                fill={CHART_VIOLET}
                radius={[8, 8, 0, 0]}
                maxBarSize={40}
              />
              <Bar dataKey="Cultes" fill={CHART_CORAL} radius={[8, 8, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Cotisations payées (FCFA)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartCotisations} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8EAF0" />
              <XAxis dataKey="name" tick={{ fill: "#8B90A0", fontSize: 12 }} axisLine={false} />
              <YAxis
                tick={{ fill: "#8B90A0", fontSize: 11 }}
                axisLine={false}
                tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
              />
              <Tooltip
                formatter={(v: number) => formatFCFA(v)}
                contentStyle={{
                  borderRadius: 12,
                  border: "none",
                  boxShadow: "0 8px 24px rgba(26,29,38,0.12)",
                }}
              />
              <Bar dataKey="Cotisations" radius={[10, 10, 0, 0]} maxBarSize={48}>
                {chartCotisations.map((_, i) => (
                  <Cell key={i} fill={ZONE_COLORS[i % ZONE_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {(data.autres.totalMembres > 0 || data.sansZone.totalMembres > 0) ? (
        <p className="text-xs text-dash-muted">
          {data.autres.totalMembres > 0
            ? `${data.autres.totalMembres} membre(s) avec une zone non officielle. `
            : null}
          {data.sansZone.totalMembres > 0
            ? `${data.sansZone.totalMembres} membre(s) sans zone renseignée.`
            : null}
        </p>
      ) : null}
    </section>
  );
}

function ChartCard({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)] ${className ?? ""}`}
    >
      <h4 className="mb-3 font-semibold text-dash-ink">{title}</h4>
      <div className="h-56 sm:h-64">{children}</div>
    </div>
  );
}

function Empty() {
  return (
    <p className="flex h-full items-center justify-center text-sm text-dash-muted">
      Aucune donnée.
    </p>
  );
}
