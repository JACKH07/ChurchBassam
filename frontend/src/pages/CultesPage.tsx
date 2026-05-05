import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateFR, formatFCFA } from "@/lib/utils";

const TYPES = [
  "CULTE_DIMANCHE",
  "CULTE_SEMAINE",
  "CULTE_PRIERE",
  "CONVENTION",
  "RETRAITE",
  "EVANGELISATION",
  "FUNERAILLE",
  "MARIAGE",
  "BAPTEME",
  "AUTRE",
];

export function CultesPage() {
  const [rows, setRows] = useState<
    {
      id: number;
      titre: string;
      type: string;
      date: string;
      predicateur?: string | null;
      nbPresents?: number | null;
      nbVisiteurs?: number | null;
      totalOffrandes?: number;
      _count: { presences: number };
    }[]
  >([]);
  const [titre, setTitre] = useState("Culte");
  const [type, setType] = useState("CULTE_DIMANCHE");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 16));

  const load = async () => {
    const { data } = await api.get("/cultes");
    setRows(data.data);
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/cultes", {
      titre,
      type,
      date: new Date(date).toISOString(),
    });
    load();
  };

  const onDelete = async (culteId: number) => {
    const ok = window.confirm("Supprimer ce culte ? Cette action est irréversible.");
    if (!ok) return;
    await api.delete(`/cultes/${culteId}`);
    load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-cma-navy">Cultes</h2>
        <p className="text-sm text-muted-foreground">Séances et feuilles de présence</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nouveau culte</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreate} className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label>Titre</Label>
              <Input value={titre} onChange={(e) => setTitre(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <select
                className="h-10 rounded-md border border-border px-3"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <Button type="submit">Créer</Button>
          </form>
        </CardContent>
      </Card>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Titre</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Prédicateur</TableHead>
            <TableHead>Présences</TableHead>
            <TableHead>Visiteurs</TableHead>
            <TableHead>Offrandes</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>{formatDateFR(r.date)}</TableCell>
              <TableCell>{r.titre}</TableCell>
              <TableCell>{r.type}</TableCell>
              <TableCell>{r.predicateur ?? "—"}</TableCell>
              <TableCell>{r.nbPresents ?? r._count.presences}</TableCell>
              <TableCell>{r.nbVisiteurs ?? 0}</TableCell>
              <TableCell>{formatFCFA(r.totalOffrandes ?? 0)}</TableCell>
              <TableCell className="space-x-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/cultes/${r.id}`}>Détail</Link>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  type="button"
                  onClick={() => onDelete(r.id)}
                >
                  Supprimer
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
