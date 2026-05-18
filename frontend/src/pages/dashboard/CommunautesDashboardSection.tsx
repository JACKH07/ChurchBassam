import { useEffect, useState } from "react";
import api from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFCFA } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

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

const CHART_COLORS = ["#1B3A6B", "#D4A017", "#2E7D32"];

function periodeLabel(mois: number, annee: number) {
  return `${String(mois).padStart(2, "0")}/${annee}`;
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

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Chargement des communautés…</p>
    );
  }

  if (error || !data) {
    return (
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {error ?? "Données indisponibles."}
      </p>
    );
  }

  const chartMembres = data.communautes.map((c) => ({
    name: c.zone,
    actifs: c.membresActifs,
    inactifs: c.membresInactifs,
  }));

  const chartPresence = data.communautes.map((c) => ({
    name: c.zone,
    taux: c.tauxPresenceMoisPct,
  }));

  return (
    <section className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-cma-navy">Vue par communauté</h3>
        <p className="text-sm text-muted-foreground">
          Détail pour chaque communauté CMA Grand-Bassam (période :{" "}
          {periodeLabel(data.periode.mois, data.periode.annee)}).
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {data.communautes.map((c, i) => (
          <Card
            key={c.zone}
            className="border-l-4"
            style={{ borderLeftColor: CHART_COLORS[i % CHART_COLORS.length] }}
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-cma-navy">{c.zone}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-muted-foreground">Membres</p>
                  <p className="text-xl font-bold text-cma-navy">{c.totalMembres}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Actifs</p>
                  <p className="text-xl font-bold text-emerald-700">{c.membresActifs}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Adultes</p>
                  <p className="font-semibold">{c.adultes}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">École du dimanche</p>
                  <p className="font-semibold">{c.enfants}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Hommes / Femmes</p>
                  <p className="font-semibold">
                    {c.hommes} / {c.femmes}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Orphelins</p>
                  <p className="font-semibold">{c.orphelins}</p>
                </div>
              </div>
              <div className="border-t pt-2 space-y-1">
                <p>
                  <span className="text-muted-foreground">Présence moy. (mois) : </span>
                  <span className="font-medium">{c.tauxPresenceMoisPct} %</span>
                </p>
                <p>
                  <span className="text-muted-foreground">Cotisations payées : </span>
                  <span className="font-medium text-cma-gold">
                    {formatFCFA(c.cotisationsMoisFCFA)}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.membresInactifs} inactif(s) · {c.nbCultesMois} culte(s) ce mois
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {(data.autres.totalMembres > 0 || data.sansZone.totalMembres > 0) ? (
        <p className="text-xs text-muted-foreground">
          {data.autres.totalMembres > 0
            ? `${data.autres.totalMembres} membre(s) avec une zone non officielle. `
            : null}
          {data.sansZone.totalMembres > 0
            ? `${data.sansZone.totalMembres} membre(s) sans zone renseignée.`
            : null}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Membres actifs / inactifs par communauté</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartMembres}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={56} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="actifs" stackId="a" fill="#2E7D32" name="Actifs" />
                <Bar dataKey="inactifs" stackId="a" fill="#C62828" name="Inactifs" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Présence moyenne du mois (%)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartPresence}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" interval={0} angle={-12} textAnchor="end" height={56} />
                <YAxis domain={[0, 100]} />
                <Tooltip formatter={(v: number) => [`${v} %`, "Taux"]} />
                <Bar dataKey="taux" fill="#1B3A6B" name="Présence" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
