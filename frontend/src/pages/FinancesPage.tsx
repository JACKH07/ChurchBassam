import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api, { roleCan, ROLES_FINANCES_GESTION } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateFR, formatFCFA } from "@/lib/utils";
import { type CulteListRow } from "@/lib/cultes";
import { TreasurerDashboard } from "@/pages/dashboard/TreasurerDashboard";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type FideleOpt = { id: number; nomPrenoms: string; codeMembre: string };
type OffParCulteRow = {
  culte: { id: number; titre: string; date: string };
  totalOffrandes: number;
};

type OffrandeRow = {
  id: number;
  montant: number;
  type: string;
  culte: { id: number; titre: string; date: string };
};

function confirmDelete(label: string) {
  return window.confirm(`Supprimer ${label} ? Cette action est irréversible.`);
}

export function FinancesPage() {
  const { user } = useAuth();
  const canManage = roleCan(user?.role, ROLES_FINANCES_GESTION);

  const [bilan, setBilan] = useState<Record<string, unknown> | null>(null);
  const [offParCulte, setOffParCulte] = useState<{ data: OffParCulteRow[] } | null>(null);
  const [offrandes, setOffrandes] = useState<OffrandeRow[]>([]);
  const [cultes, setCultes] = useState<CulteListRow[]>([]);
  const [cotisations, setCotisations] = useState<
    {
      id: number;
      fidele: { nomPrenoms: string };
      mois: number;
      statut: string;
      montant: number;
    }[]
  >([]);
  const [dons, setDons] = useState<
    {
      id: number;
      montant: number;
      objet?: string | null;
      fidele: { nomPrenoms: string } | null;
    }[]
  >([]);
  const [depenses, setDepenses] = useState<
    { id: number; libelle: string; montant: number; categorie: string }[]
  >([]);
  const [fideles, setFideles] = useState<FideleOpt[]>([]);

  const [offCulteId, setOffCulteId] = useState("");
  const [offMontant, setOffMontant] = useState("");
  const [offType, setOffType] = useState("ORDINAIRE");

  const [cotFideleId, setCotFideleId] = useState("");
  const [cotMois, setCotMois] = useState(String(new Date().getMonth() + 1));
  const [cotAnnee, setCotAnnee] = useState(String(new Date().getFullYear()));
  const [cotMontant, setCotMontant] = useState("");
  const [cotStatut, setCotStatut] = useState("PAYE");

  const [donFideleId, setDonFideleId] = useState("");
  const [donMontant, setDonMontant] = useState("");
  const [donObjet, setDonObjet] = useState("");

  const [depLibelle, setDepLibelle] = useState("");
  const [depMontant, setDepMontant] = useState("");
  const [depCategorie, setDepCategorie] = useState("FONCTIONNEMENT");

  const load = useCallback(async () => {
    const [b, o, offList, cultesRes, c, d, de] = await Promise.all([
      api.get("/finances/bilan"),
      api.get("/finances/offrandes-par-culte"),
      api.get<OffrandeRow[]>("/finances/offrandes"),
      api.get<{ data: CulteListRow[] }>("/cultes", { params: { page: 1, limit: 100 } }),
      api.get("/finances/cotisations"),
      api.get("/finances/dons"),
      api.get("/finances/depenses"),
    ]);
    setBilan(b.data);
    setOffParCulte(o.data);
    setOffrandes(offList.data ?? []);
    setCultes(cultesRes.data.data ?? []);
    setCotisations(c.data);
    setDons(d.data);
    setDepenses(de.data);
  }, []);

  useEffect(() => {
    load();
    if (canManage) {
      api
        .get<{ data: FideleOpt[] }>("/fideles", { params: { page: 1, limit: 500 } })
        .then((r) => setFideles(r.data.data ?? []))
        .catch(() => setFideles([]));
    }
  }, [load, canManage]);

  const chartData =
    offParCulte?.data.map((x, i) => ({
      n: `C${i + 1}`,
      total: x.totalOffrandes,
    })) ?? [];

  const onOffrande = async (e: FormEvent) => {
    e.preventDefault();
    if (!offCulteId || !offMontant) return;
    await api.post("/finances/offrandes", {
      culteId: Number(offCulteId),
      montant: Number(offMontant),
      type: offType,
    });
    setOffMontant("");
    load();
  };

  const onCotisation = async (e: FormEvent) => {
    e.preventDefault();
    if (!cotFideleId || !cotMontant) return;
    await api.post("/finances/cotisations", {
      fideleId: Number(cotFideleId),
      montant: Number(cotMontant),
      mois: Number(cotMois),
      annee: Number(cotAnnee),
      statut: cotStatut,
    });
    setCotMontant("");
    load();
  };

  const onDon = async (e: FormEvent) => {
    e.preventDefault();
    if (!donMontant) return;
    await api.post("/finances/dons", {
      fideleId: donFideleId ? Number(donFideleId) : null,
      montant: Number(donMontant),
      objet: donObjet || null,
    });
    setDonMontant("");
    setDonObjet("");
    load();
  };

  const onDepense = async (e: FormEvent) => {
    e.preventDefault();
    if (!depLibelle || !depMontant) return;
    await api.post("/finances/depenses", {
      libelle: depLibelle,
      montant: Number(depMontant),
      categorie: depCategorie,
    });
    setDepLibelle("");
    setDepMontant("");
    load();
  };

  const deleteOffrande = async (id: number) => {
    if (!confirmDelete("cette offrande")) return;
    await api.delete(`/finances/offrandes/${id}`);
    load();
  };

  const deleteCotisation = async (id: number) => {
    if (!confirmDelete("cette cotisation")) return;
    await api.delete(`/finances/cotisations/${id}`);
    load();
  };

  const deleteDon = async (id: number) => {
    if (!confirmDelete("ce don")) return;
    await api.delete(`/finances/dons/${id}`);
    load();
  };

  const deleteDepense = async (id: number) => {
    if (!confirmDelete("cette dépense")) return;
    await api.delete(`/finances/depenses/${id}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-dash-ink sm:text-3xl">Finances</h2>
        <p className="text-sm text-dash-muted">
          Offrandes, cotisations, dons et dépenses de l&apos;église
          {canManage ? " — vous pouvez saisir et consulter toutes les opérations." : ""}
        </p>
      </div>

      <Tabs defaultValue="vue">
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="vue">Vue d&apos;ensemble</TabsTrigger>
          <TabsTrigger value="offrandes">Offrandes</TabsTrigger>
          <TabsTrigger value="cotisations">Cotisations</TabsTrigger>
          <TabsTrigger value="dons">Dons</TabsTrigger>
          <TabsTrigger value="depenses">Dépenses</TabsTrigger>
          <TabsTrigger value="bilan">Bilan</TabsTrigger>
        </TabsList>

        <TabsContent value="vue" className="mt-4">
          <TreasurerDashboard embedded />
        </TabsContent>

        <TabsContent value="offrandes" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enregistrer une offrande</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onOffrande} className="flex flex-wrap items-end gap-3">
                  <div className="space-y-2 w-full sm:min-w-[200px]">
                    <Label>Culte</Label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={offCulteId}
                      onChange={(e) => setOffCulteId(e.target.value)}
                      required
                    >
                      <option value="">— Choisir —</option>
                      {cultes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.titre} ({formatDateFR(c.date)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Montant (FCFA)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={offMontant}
                      onChange={(e) => setOffMontant(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <select
                      className="flex h-10 rounded-md border px-2 text-sm"
                      value={offType}
                      onChange={(e) => setOffType(e.target.value)}
                    >
                      {["ORDINAIRE", "DEDICACE", "PROJET", "MISSION", "SPECIAL"].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit">Ajouter</Button>
                </form>
                <p className="mt-2 text-xs text-muted-foreground">
                  Ou ouvrez un culte via{" "}
                  <Link to="/cultes" className="text-cma-navy underline">
                    Cultes → Détail
                  </Link>
                  .
                </p>
              </CardContent>
            </Card>
          ) : null}
          <div className="h-64 rounded-lg border bg-white p-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <XAxis dataKey="n" />
                <YAxis />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
                <Line type="monotone" dataKey="total" stroke="#5B4FE9" name="Offrandes" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Culte</TableHead>
                <TableHead>Total</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cultes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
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
                    <TableCell>
                      {c.titre}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {formatDateFR(c.date)}
                      </span>
                    </TableCell>
                    <TableCell>{formatFCFA(c.totalOffrandes ?? 0)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/cultes/${c.id}`}>Offrandes</Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {canManage ? (
            <div className="table-shell">
              <p className="border-b px-3 py-2 text-sm font-medium text-cma-navy">
                Détail des offrandes enregistrées
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Culte</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Montant</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offrandes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                        Aucune offrande enregistrée.
                      </TableCell>
                    </TableRow>
                  ) : (
                    offrandes.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell>
                          {o.culte.titre}
                          <span className="ml-1 text-xs text-muted-foreground">
                            {formatDateFR(o.culte.date)}
                          </span>
                        </TableCell>
                        <TableCell>{o.type}</TableCell>
                        <TableCell>{formatFCFA(o.montant)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteOffrande(o.id)}
                          >
                            Supprimer
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="cotisations" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enregistrer une cotisation</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onCotisation} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-2 sm:col-span-2">
                    <Label>Membre</Label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input px-3 text-sm"
                      value={cotFideleId}
                      onChange={(e) => setCotFideleId(e.target.value)}
                      required
                    >
                      <option value="">— Choisir —</option>
                      {fideles.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nomPrenoms} ({f.codeMembre})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Mois</Label>
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={cotMois}
                      onChange={(e) => setCotMois(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Année</Label>
                    <Input
                      type="number"
                      value={cotAnnee}
                      onChange={(e) => setCotAnnee(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Montant (FCFA)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={cotMontant}
                      onChange={(e) => setCotMontant(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Statut</Label>
                    <select
                      className="flex h-10 w-full rounded-md border px-3 text-sm"
                      value={cotStatut}
                      onChange={(e) => setCotStatut(e.target.value)}
                    >
                      <option value="PAYE">Payé</option>
                      <option value="EN_ATTENTE">En attente</option>
                      <option value="RETARD">Retard</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button type="submit">Enregistrer</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Membre</TableHead>
                <TableHead>Mois</TableHead>
                <TableHead>Montant</TableHead>
                <TableHead>Statut</TableHead>
                {canManage ? <TableHead className="text-right">Action</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {cotisations.slice(0, 100).map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.fidele.nomPrenoms}</TableCell>
                  <TableCell>{c.mois}</TableCell>
                  <TableCell>{formatFCFA(c.montant)}</TableCell>
                  <TableCell>
                    <span
                      className={
                        c.statut === "PAYE"
                          ? "text-emerald-700"
                          : c.statut === "RETARD"
                            ? "text-red-700"
                            : "text-amber-700"
                      }
                    >
                      {c.statut}
                    </span>
                  </TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteCotisation(c.id)}
                      >
                        Supprimer
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="dons" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enregistrer un don</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onDon} className="flex flex-wrap items-end gap-3">
                  <div className="space-y-2 w-full sm:min-w-[200px]">
                    <Label>Donateur (optionnel)</Label>
                    <select
                      className="flex h-10 w-full rounded-md border px-3 text-sm"
                      value={donFideleId}
                      onChange={(e) => setDonFideleId(e.target.value)}
                    >
                      <option value="">Anonyme</option>
                      {fideles.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nomPrenoms}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Objet</Label>
                    <Input value={donObjet} onChange={(e) => setDonObjet(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Montant (FCFA)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={donMontant}
                      onChange={(e) => setDonMontant(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit">Enregistrer</Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Donateur</TableHead>
                <TableHead>Objet</TableHead>
                <TableHead>Montant</TableHead>
                {canManage ? <TableHead className="text-right">Action</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {dons.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.fidele?.nomPrenoms ?? "Anonyme"}</TableCell>
                  <TableCell>{d.objet ?? "—"}</TableCell>
                  <TableCell>{formatFCFA(d.montant)}</TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteDon(d.id)}
                      >
                        Supprimer
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="depenses" className="space-y-4">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enregistrer une dépense</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onDepense} className="flex flex-wrap items-end gap-3">
                  <div className="space-y-2 w-full sm:min-w-[200px]">
                    <Label>Libellé</Label>
                    <Input
                      value={depLibelle}
                      onChange={(e) => setDepLibelle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Catégorie</Label>
                    <Input
                      value={depCategorie}
                      onChange={(e) => setDepCategorie(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Montant (FCFA)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={depMontant}
                      onChange={(e) => setDepMontant(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit">Enregistrer</Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Libellé</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Montant</TableHead>
                {canManage ? <TableHead className="text-right">Action</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {depenses.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.libelle}</TableCell>
                  <TableCell>{d.categorie}</TableCell>
                  <TableCell>{formatFCFA(d.montant)}</TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteDepense(d.id)}
                      >
                        Supprimer
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="bilan">
          {bilan?.recettes ? (
            <div className="rounded-lg border bg-white p-6 text-sm space-y-2">
              <p className="font-semibold text-cma-navy">Recettes</p>
              <p>
                Offrandes :{" "}
                {formatFCFA((bilan.recettes as { offrandes: number }).offrandes)}
              </p>
              <p>Dons : {formatFCFA((bilan.recettes as { dons: number }).dons)}</p>
              <p>
                Cotisations :{" "}
                {formatFCFA((bilan.recettes as { cotisations: number }).cotisations)}
              </p>
              <p className="font-medium">
                Total : {formatFCFA((bilan.recettes as { total: number }).total)}
              </p>
              <p className="pt-2">Dépenses : {formatFCFA(bilan.depenses as number)}</p>
              <p className="text-lg font-bold text-cma-gold">
                Solde : {formatFCFA(bilan.solde as number)}
              </p>
            </div>
          ) : (
            <p>Chargement…</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
