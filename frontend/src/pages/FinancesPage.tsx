import { useEffect, useState } from "react";
import api from "@/api/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatFCFA } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export function FinancesPage() {
  const [bilan, setBilan] = useState<Record<string, unknown> | null>(null);
  const [offParCulte, setOffParCulte] = useState<{ data: { totalOffrandes: number }[] } | null>(null);
  const [cotisations, setCotisations] = useState<
    { fidele: { nomPrenoms: string }; mois: number; statut: string; montant: number }[]
  >([]);
  const [dons, setDons] = useState<
    { montant: number; objet?: string | null; fidele: { nomPrenoms: string } | null }[]
  >([]);
  const [depenses, setDepenses] = useState<{ libelle: string; montant: number; categorie: string }[]>(
    []
  );

  useEffect(() => {
    (async () => {
      const [b, o, c, d, de] = await Promise.all([
        api.get("/finances/bilan"),
        api.get("/finances/offrandes-par-culte"),
        api.get("/finances/cotisations"),
        api.get("/finances/dons"),
        api.get("/finances/depenses"),
      ]);
      setBilan(b.data);
      setOffParCulte(o.data);
      setCotisations(c.data);
      setDons(d.data);
      setDepenses(de.data);
    })();
  }, []);

  const chartData =
    offParCulte?.data.map((x, i) => ({
      n: `C${i + 1}`,
      total: x.totalOffrandes,
    })) ?? [];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-cma-navy">Finances</h2>
      <Tabs defaultValue="offrandes">
        <TabsList>
          <TabsTrigger value="offrandes">Offrandes</TabsTrigger>
          <TabsTrigger value="cotisations">Cotisations</TabsTrigger>
          <TabsTrigger value="dons">Dons</TabsTrigger>
          <TabsTrigger value="depenses">Dépenses</TabsTrigger>
          <TabsTrigger value="bilan">Bilan</TabsTrigger>
        </TabsList>
        <TabsContent value="offrandes" className="space-y-4">
          <div className="h-64 rounded-lg border bg-white p-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <XAxis dataKey="n" />
                <YAxis />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
                <Line type="monotone" dataKey="total" stroke="#1B3A6B" name="Offrandes" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Total culte</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offParCulte?.data.map((row, i) => (
                <TableRow key={i}>
                  <TableCell>{formatFCFA(row.totalOffrandes)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="cotisations">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Membre</TableHead>
                <TableHead>Mois</TableHead>
                <TableHead>Montant</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cotisations.slice(0, 100).map((c, i) => (
                <TableRow key={i}>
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="dons">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Donateur</TableHead>
                <TableHead>Objet</TableHead>
                <TableHead>Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dons.map((d, i) => (
                <TableRow key={i}>
                  <TableCell>{d.fidele?.nomPrenoms ?? "Anonyme"}</TableCell>
                  <TableCell>{d.objet ?? "—"}</TableCell>
                  <TableCell>{formatFCFA(d.montant)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="depenses">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Libellé</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {depenses.map((d, i) => (
                <TableRow key={i}>
                  <TableCell>{d.libelle}</TableCell>
                  <TableCell>{d.categorie}</TableCell>
                  <TableCell>{formatFCFA(d.montant)}</TableCell>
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
              <p>
                Dons : {formatFCFA((bilan.recettes as { dons: number }).dons)}
              </p>
              <p>
                Cotisations :{" "}
                {formatFCFA((bilan.recettes as { cotisations: number }).cotisations)}
              </p>
              <p className="font-medium">
                Total :{" "}
                {formatFCFA((bilan.recettes as { total: number }).total)}
              </p>
              <p className="pt-2">
                Dépenses : {formatFCFA(bilan.depenses as number)}
              </p>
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
