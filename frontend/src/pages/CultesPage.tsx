import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import api, {
  roleCan,
  ROLES_CULTES_CREATION,
  ROLES_CULTES_SUPPRESSION,
} from "@/api/client";
import { useAuth } from "@/store/auth";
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

import { CULTE_TYPES, culteTypeLabel } from "@/lib/cultes";

type CulteRow = {
  id: number;
  titre: string;
  type: string;
  date: string;
  predicateur?: string | null;
  nbPresents?: number | null;
  nbVisiteurs?: number | null;
  totalOffrandes?: number;
  _count: { presences: number };
};

type ListMeta = { page: number; limit: number; total: number; totalPages: number };

export function CultesPage() {
  const { user } = useAuth();
  const canCreate = roleCan(user?.role, ROLES_CULTES_CREATION);
  const canDelete = roleCan(user?.role, ROLES_CULTES_SUPPRESSION);

  const [rows, setRows] = useState<CulteRow[]>([]);
  const [meta, setMeta] = useState<ListMeta>({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [titre, setTitre] = useState("Culte");
  const [type, setType] = useState("CULTE_DIMANCHE");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 16));

  const load = async (page = meta.page) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get("/cultes", { params: { page, limit: meta.limit } });
      setRows(data.data ?? []);
      setMeta(data.meta ?? { page: 1, limit: 50, total: 0, totalPages: 0 });
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible de charger la liste des cultes.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/cultes", {
        titre,
        type,
        date: new Date(date).toISOString(),
      });
      setTitre("Culte");
      await load(1);
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible de créer le culte.");
    }
  };

  const onDelete = async (culteId: number) => {
    const ok = window.confirm("Supprimer ce culte ? Cette action est irréversible.");
    if (!ok) return;
    await api.delete(`/cultes/${culteId}`);
    load(meta.page);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Liste des cultes</h2>
          <p className="text-sm text-muted-foreground">
            {meta.total > 0
              ? `${meta.total} culte${meta.total > 1 ? "s" : ""} enregistré${meta.total > 1 ? "s" : ""}`
              : "Aucun culte pour le moment — créez une séance pour saisir les offrandes."}
          </p>
        </div>
        {meta.totalPages > 1 ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.page <= 1 || loading}
              onClick={() => load(meta.page - 1)}
            >
              Précédent
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {meta.page} / {meta.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => load(meta.page + 1)}
            >
              Suivant
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nouveau culte</CardTitle>
            <p className="text-sm text-muted-foreground">
              Enregistrez chaque séance (dimanche, semaine, convention…) avant de saisir les
              offrandes dans le détail.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={onCreate} className="flex flex-wrap items-end gap-4">
              <div className="w-full space-y-2 sm:min-w-[160px] sm:w-auto">
                <Label>Titre</Label>
                <Input value={titre} onChange={(e) => setTitre(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <select
                  className="h-10 w-full min-w-0 rounded-md border border-border px-3 text-sm sm:min-w-[180px] sm:w-auto"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {CULTE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Date et heure</Label>
                <Input
                  type="datetime-local"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <Button type="submit">Créer le culte</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="table-shell">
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
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  Chargement…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  Aucun culte en base.{" "}
                  {canCreate
                    ? "Utilisez le formulaire ci-dessus pour en ajouter un."
                    : "Demandez à un secrétaire ou au super administrateur d’en créer un."}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{formatDateFR(r.date)}</TableCell>
                  <TableCell className="font-medium text-cma-navy">{r.titre}</TableCell>
                  <TableCell>{culteTypeLabel(r.type)}</TableCell>
                  <TableCell>{r.predicateur ?? "—"}</TableCell>
                  <TableCell>{r.nbPresents ?? r._count.presences}</TableCell>
                  <TableCell>{r.nbVisiteurs ?? 0}</TableCell>
                  <TableCell>{formatFCFA(r.totalOffrandes ?? 0)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/cultes/${r.id}`}>
                          {user?.role === "TRESORIER" ? "Offrandes" : "Détail"}
                        </Link>
                      </Button>
                      {canDelete ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          type="button"
                          onClick={() => onDelete(r.id)}
                        >
                          Supprimer
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
