import { useEffect, useState } from "react";
import api from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFCFA } from "@/lib/utils";
import type { FamilleStatRow } from "@/pages/dashboard/FamillesDashboardSection";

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
  byFamille?: FamilleStatRow[];
  nbFamilles?: number;
};

type ParCommunautePayload = {
  periode: { mois: number; annee: number };
  communautes: CommunauteKpi[];
  familles?: FamilleStatRow[];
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
                  {(c.nbFamilles ?? c.byFamille?.length ?? 0) > 0
                    ? ` · ${c.nbFamilles ?? c.byFamille?.length} famille(s)`
                    : null}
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

      {data.communautes.some((c) => (c.byFamille?.length ?? 0) > 0) ? (
        <div className="space-y-4">
          <h4 className="text-base font-semibold text-cma-navy">Familles par communauté</h4>
          <div className="grid gap-4 lg:grid-cols-3">
            {data.communautes.map((c, i) => (
              <Card
                key={`fam-${c.zone}`}
                className="border-l-4"
                style={{ borderLeftColor: CHART_COLORS[i % CHART_COLORS.length] }}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-cma-navy">{c.zone}</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto text-sm">
                  {(c.byFamille?.length ?? 0) === 0 ? (
                    <p className="text-muted-foreground">Aucune famille renseignée.</p>
                  ) : (
                    <table className="w-full">
                      <thead>
                        <tr className="border-b text-left text-xs text-muted-foreground">
                          <th className="pb-1 pr-2">Famille</th>
                          <th className="pb-1 text-right">T.</th>
                          <th className="pb-1 text-right text-emerald-700">A.</th>
                          <th className="pb-1 text-right text-red-700">I.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.byFamille!.map((f) => (
                          <tr key={f.famille} className="border-b border-border/50 last:border-0">
                            <td className="py-1 pr-2 font-medium">{f.famille}</td>
                            <td className="py-1 text-right">{f.total}</td>
                            <td className="py-1 text-right text-emerald-700">{f.actifs}</td>
                            <td className="py-1 text-right text-red-700">{f.inactifs}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

    </section>
  );
}
