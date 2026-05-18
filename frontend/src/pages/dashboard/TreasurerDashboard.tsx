import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const COLORS = ["#1B3A6B", "#D4A017", "#2E7D32", "#C62828", "#6A1B9A"];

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

function axiosMessage(err: unknown): string {
  const ax = err as { response?: { data?: { message?: string } }; message?: string };
  return ax.response?.data?.message ?? ax.message ?? "";
}

export function TreasurerDashboard() {
  const [bilan, setBilan] = useState<BilanPayload | null>(null);
  const [offParCulte, setOffParCulte] = useState<OffParCulteRow[]>([]);
  const [cultes, setCultes] = useState<CulteListRow[]>([]);
  const [cotisations, setCotisations] = useState<
    { montant: number; statut: string; mois: number; annee: number }[]
  >([]);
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
      api
        .get<{ montant: number; statut: string; mois: number; annee: number }[]>(
          "/finances/cotisations"
        )
        .catch((e) => {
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
  const cotisationsMois = cotisations.filter(
    (c) => c.mois === moisCourant && c.annee === anneeCourante
  );

  const recettesPie = [
    { name: "Offrandes", value: recettes.offrandes },
    { name: "Dons", value: recettes.dons },
    { name: "Cotisations payées", value: recettes.cotisations },
  ].filter((x) => x.value > 0);

  const offrandesCulteChart = offParCulte.map((r, i) => ({
      name: `${r.culte.titre} (${formatDateFR(r.culte.date).slice(0, 10)})`,
      short: `C${i + 1}`,
      total: r.totalOffrandes,
    }));

  const depensesParCategorie = Object.entries(
    depenses.reduce<Record<string, number>>((acc, d) => {
      const cat = d.categorie?.trim() || "Autre";
      acc[cat] = (acc[cat] ?? 0) + d.montant;
      return acc;
    }, {})
  )
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);

  const cotPayees = cotisationsMois.filter((c) => c.statut === "PAYE").length;
  const cotEnAttente = cotisationsMois.filter((c) => c.statut === "EN_ATTENTE").length;
  const cotRetard = cotisationsMois.filter((c) => c.statut === "RETARD").length;

  const periodeLabel = bilan?.periode
    ? `${String(bilan.periode.mois).padStart(2, "0")}/${bilan.periode.annee}`
    : "mois en cours";

  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-cma-navy">Tableau de bord — Finances</h2>
        <p className="text-muted-foreground">Chargement…</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Tableau de bord — Finances</h2>
          <p className="text-sm text-muted-foreground">
            Statistiques financières de l&apos;église (période : {periodeLabel}). Saisie détaillée
            dans la page Finances.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/finances">Ouvrir Finances →</Link>
        </Button>
      </div>
      {warnings.length > 0 ? (
        <div
          className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Offrandes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-cma-gold">{formatFCFA(recettes.offrandes)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Dons</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-cma-navy">{formatFCFA(recettes.dons)}</p>
            <p className="text-xs text-muted-foreground">{dons.length} enregistrement(s)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Cotisations payées
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-cma-navy">{formatFCFA(recettes.cotisations)}</p>
            <p className="text-xs text-muted-foreground">
              {cotPayees} payée(s) · {cotEnAttente} attente · {cotRetard} retard
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total recettes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700">{formatFCFA(recettes.total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Dépenses</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-700">{formatFCFA(depensesTotal)}</p>
            <p className="text-xs text-muted-foreground">{depenses.length} ligne(s)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Solde</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${solde >= 0 ? "text-cma-navy" : "text-red-700"}`}>
              {formatFCFA(solde)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Répartition des recettes</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {recettesPie.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune recette sur la période.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={recettesPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, value }) =>
                      `${name} : ${formatFCFA(Number(value))}`
                    }
                  >
                    {recettesPie.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Offrandes par culte (période)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {offrandesCulteChart.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun culte ce mois-ci.{" "}
                <Link to="/cultes" className="text-cma-navy underline">
                  Créer un culte
                </Link>
                .
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={offrandesCulteChart}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="short" />
                  <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip
                    formatter={(v: number) => formatFCFA(v)}
                    labelFormatter={(_, p) => p?.[0]?.payload?.name ?? ""}
                  />
                  <Bar dataKey="total" fill="#1B3A6B" name="Offrandes" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Dépenses par catégorie</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {depensesParCategorie.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune dépense sur la période.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={depensesParCategorie} margin={{ bottom: 48 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={70}
                  />
                  <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                  <Bar dataKey="total" fill="#C62828" name="Montant" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Liste des cultes</CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link to="/cultes">Gérer les cultes →</Link>
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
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
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    Aucun culte enregistré.{" "}
                    <Link to="/cultes" className="text-cma-navy underline">
                      Créer un culte
                    </Link>
                    .
                  </TableCell>
                </TableRow>
              ) : (
                cultes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="whitespace-nowrap">{formatDateFR(c.date)}</TableCell>
                    <TableCell className="font-medium text-cma-navy">{c.titre}</TableCell>
                    <TableCell>{culteTypeLabel(c.type)}</TableCell>
                    <TableCell>{formatFCFA(c.totalOffrandes ?? 0)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/cultes/${c.id}`}>Offrandes</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
