import { useEffect, useState } from "react";
import api from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export function DashboardPage() {
  const [summary, setSummary] = useState<{
    kpi: {
      totalMembresActifs: number;
      tauxPresenceMoyenMoisPct: number;
      totalOffrandesMoisFCFA: number;
      evenementsAVenir: number;
    };
    prochainsEvenements: { id: number; titre: string; dateDebut: string; lieu?: string | null }[];
  } | null>(null);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [series, setSeries] = useState<{ mois: string; presents: number }[]>([]);
  const [anniversaires, setAnniversaires] = useState<
    { id: number; nomPrenoms: string; dateNaissance: string }[]
  >([]);
  const [annonces, setAnnonces] = useState<
    { id: number; titre: string; contenu: string; createdAt: string }[]
  >([]);

  useEffect(() => {
    (async () => {
      try {
        const [s, st, ser, anniv, annon] = await Promise.all([
          api.get("/dashboard/summary"),
          api.get("/fideles/stats"),
          api.get("/presences/series"),
          api.get("/fideles/anniversaires"),
          api.get("/annonces"),
        ]);
        setSummary(s.data);
        setStats(st.data);
        setSeries(ser.data);
        setAnniversaires(anniv.data);
        setAnnonces(annoncesSlice(annon.data));
      } catch {
        /* géré par intercepteur */
      }
    })();
  }, []);

  const genreData =
    (stats?.byGenre as { genre: string; count: number }[] | undefined)?.map((g) => ({
      name: g.genre === "M" ? "Hommes" : "Femmes",
      value: g.count,
    })) ?? [];

  const zoneData =
    (stats?.byZone as { zone: string | null; count: number }[] | undefined)?.map((z) => ({
      name: z.zone ?? "—",
      count: z.count,
    })) ?? [];

  const matRaw =
    (stats?.byStatutMatrimonial as { statut: string | null; count: number }[] | undefined) ?? [];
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
    (stats?.baptemes as { estBaptise: boolean; count: number }[] | undefined)?.map((b) => ({
      name: b.estBaptise ? "Baptisés" : "Non baptisés",
      value: b.count,
    })) ?? [];

  const topAct =
    (stats?.topActivitesReligieuses as { activite: string | null; count: number }[] | undefined)?.map(
      (a) => ({
        name: (a.activite ?? "").slice(0, 20),
        count: a.count,
      })
    ) ?? [];

  if (!summary || !stats) {
    return <p className="text-muted-foreground">Chargement du tableau de bord…</p>;
  }

  const k = summary.kpi;
  const totalAdultes = (stats.totalAdultes as number | undefined) ?? 0;
  const totalEnfants = (stats.totalEnfants as number | undefined) ?? 0;
  const totalOrphelins = (stats.totalOrphelins as number | undefined) ?? 0;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-cma-navy">Tableau de bord</h2>
        <p className="text-sm text-muted-foreground">
          Vue d’ensemble — membres, présences, finances et événements
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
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
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Présences (12 derniers mois)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="mois" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="presents" stroke="#1B3A6B" name="Présences" />
              </LineChart>
            </ResponsiveContainer>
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
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={matData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="shortName" interval={0} angle={-15} textAnchor="end" height={70} />
                <YAxis />
                <Tooltip
                  formatter={(value) => [value, "Nombre"]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.name ?? ""
                  }
                />
                <Bar dataKey="count" fill="#D4A017" />
              </BarChart>
            </ResponsiveContainer>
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
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topAct} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={120} />
                <Tooltip />
                <Bar dataKey="count" fill="#1B3A6B" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Anniversaires du mois</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {anniversaires.length === 0 ? (
              <p className="text-muted-foreground">Aucun anniversaire ce mois-ci.</p>
            ) : (
              anniversaires.slice(0, 12).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                >
                  <span className="font-medium">{a.nomPrenoms}</span>
                  <span className="rounded-full bg-cma-gold/20 px-2 py-0.5 text-xs text-cma-navy">
                    {formatDateFR(a.dateNaissance).slice(0, 5)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Prochains événements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {summary.prochainsEvenements.map((ev) => (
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
