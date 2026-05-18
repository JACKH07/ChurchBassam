import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { Role } from "@/api/client";
import { roleCan, ROLES_FIDELES } from "@/api/client";
import { useAuth } from "@/store/auth";

type FideleRow = {
  id: number;
  codeMembre: string;
  categorie: "ECOLE_DIMANCHE" | "ADULTE";
  classeEcoleDimanche?: string | null;
  nomPrenoms: string;
  genre: string;
  zone?: string | null;
  contact?: string | null;
  activiteReligieuse1?: string | null;
  estActif: boolean;
  estBaptise: boolean;
  photoUrl?: string | null;
  user?: { role: Role } | null;
};

type FideleStats = {
  totalEnfants: number;
  totalOrphelins: number;
  totalAdultes: number;
  byClasseEcoleDimanche: { classe?: string | null; count: number }[];
  byGenre: { genre: string; count: number }[];
};

export function FidelesPage() {
  const { user } = useAuth();
  const scopeZone = user?.communauteZone?.trim() ?? "";
  const canEdit = roleCan(user?.role, ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE"]);
  const canImport = roleCan(user?.role, ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE"]);
  const canImportExcel = canImport && !scopeZone;

  const [search, setSearch] = useState("");
  const [categorie, setCategorie] = useState("");
  const [classeEcole, setClasseEcole] = useState("");
  const [departementId, setDepartementId] = useState("");
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState<FideleStats | null>(null);
  const [departements, setDepartements] = useState<{ id: number; nom: string }[]>([]);
  const [data, setData] = useState<{ data: FideleRow[]; meta: { total: number; totalPages: number } } | null>(null);

  const load = async (p = page, q = search) => {
    const { data: res } = await api.get("/fideles", {
      params: {
        page: p,
        limit: 20,
        search: q || undefined,
        categorie: categorie || undefined,
        classeEcoleDimanche:
          categorie === "ECOLE_DIMANCHE" ? classeEcole || undefined : undefined,
        departementId:
          categorie === "ADULTE" && departementId ? Number(departementId) : undefined,
      },
    });
    setData(res);
  };

  const loadStats = async () => {
    const { data: res } = await api.get("/fideles/stats");
    setStats(res);
  };

  useEffect(() => {
    load(page, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    if (categorie !== "ECOLE_DIMANCHE") setClasseEcole("");
    if (categorie !== "ADULTE") setDepartementId("");
  }, [categorie]);

  useEffect(() => {
    (async () => {
      const { data: d } = await api.get("/departements");
      setDepartements((d ?? []).map((x: { id: number; nom: string }) => ({ id: x.id, nom: x.nom })));
      await loadStats();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSearch = async (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    await load(1, search);
  };

  const exportXlsx = async () => {
    const res = await api.get("/fideles/export", { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = "fideles-export.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    await api.post("/fideles/import", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    load();
    loadStats();
  };

  const onDelete = async (id: number) => {
    const ok = window.confirm("Supprimer ce membre ? Cette action est irréversible.");
    if (!ok) return;
    await api.delete(`/fideles/${id}`);
    setPage(1);
    await load(1, search);
    await loadStats();
  };

  if (!roleCan(user?.role, ROLES_FIDELES)) {
    return <p className="text-muted-foreground">Accès non autorisé.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Fidèles</h2>
          <p className="text-sm text-muted-foreground">
            {scopeZone
              ? `Membres de votre communauté (${scopeZone}) — même interface, données filtrées.`
              : "Membres de l’église"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImportExcel ? (
            <>
              <Button variant="outline" asChild>
                <label className="cursor-pointer">
                  Importer Excel
                  <input type="file" accept=".xlsx" className="hidden" onChange={onImport} />
                </label>
              </Button>
              <Button variant="outline" type="button" onClick={exportXlsx}>
                Exporter Excel
              </Button>
            </>
          ) : canImport ? (
            <Button variant="outline" type="button" onClick={exportXlsx}>
              Exporter Excel
            </Button>
          ) : null}
          {canEdit ? (
            <Button variant="gold" asChild>
              <Link to="/fideles/nouveau">Nouveau fidèle</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <form onSubmit={onSearch} className="flex max-w-full flex-col gap-2 sm:max-w-3xl sm:flex-row sm:flex-wrap">
        <select
          className="h-10 w-full rounded-md border border-border px-3 sm:w-auto"
          value={categorie}
          onChange={(e) => setCategorie(e.target.value)}
        >
          <option value="">Toutes catégories</option>
          <option value="ECOLE_DIMANCHE">Enfants (École du Dimanche)</option>
          <option value="ADULTE">Adultes</option>
        </select>
        {categorie === "ECOLE_DIMANCHE" ? (
          <Input
            placeholder="Classe École du Dimanche"
            value={classeEcole}
            onChange={(e) => setClasseEcole(e.target.value)}
          />
        ) : null}
        {categorie === "ADULTE" ? (
          <select
            className="h-10 rounded-md border border-border px-3"
            value={departementId}
            onChange={(e) => setDepartementId(e.target.value)}
          >
            <option value="">Tous départements</option>
            {departements.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nom}
              </option>
            ))}
          </select>
        ) : null}
        <Input
          placeholder="Recherche nom ou code…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="default">
          Rechercher
        </Button>
      </form>

      {!data ? (
        <p className="text-muted-foreground">Chargement…</p>
      ) : (
        <>
          {stats ? (
            <div className="grid gap-3 md:grid-cols-4">
              <div className="rounded-md border bg-white p-3 text-sm">
                <p className="text-muted-foreground">Total enfants</p>
                <p className="text-xl font-bold">{stats.totalEnfants}</p>
              </div>
              <div className="rounded-md border bg-white p-3 text-sm">
                <p className="text-muted-foreground">Total adultes</p>
                <p className="text-xl font-bold">{stats.totalAdultes}</p>
              </div>
              <div className="rounded-md border bg-white p-3 text-sm">
                <p className="text-muted-foreground">Orphelins</p>
                <p className="text-xl font-bold">{stats.totalOrphelins}</p>
              </div>
              <div className="rounded-md border bg-white p-3 text-sm">
                <p className="text-muted-foreground">Répartition H/F</p>
                <p className="font-medium">
                  {stats.byGenre.map((g) => `${g.genre}: ${g.count}`).join(" • ") || "—"}
                </p>
              </div>
            </div>
          ) : null}
          {stats?.byClasseEcoleDimanche?.length ? (
            <div className="rounded-md border bg-white p-3 text-sm">
              <p className="mb-1 font-medium text-cma-navy">Nombre par classe</p>
              <p className="text-muted-foreground">
                {stats.byClasseEcoleDimanche
                  .map((c) => `${c.classe ?? "Non définie"}: ${c.count}`)
                  .join(" • ")}
              </p>
            </div>
          ) : null}
          <div className="table-shell">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Photo</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Genre</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Activité</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Statut</TableHead>
                  {canEdit ? <TableHead>Action</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      {f.photoUrl ? (
                        <img
                          src={f.photoUrl}
                          alt=""
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-muted" />
                      )}
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/fideles/${f.id}`}
                        className="font-medium text-cma-navy underline-offset-2 hover:underline"
                      >
                        {f.codeMembre}
                      </Link>
                    </TableCell>
                    <TableCell>{f.nomPrenoms}</TableCell>
                    <TableCell>
                      {f.categorie === "ECOLE_DIMANCHE" ? "École du Dimanche" : "Adulte"}
                    </TableCell>
                    <TableCell>{f.classeEcoleDimanche ?? "—"}</TableCell>
                    <TableCell>{f.genre}</TableCell>
                    <TableCell>{f.zone ?? "—"}</TableCell>
                    <TableCell className="max-w-[140px] truncate">
                      {f.activiteReligieuse1 ?? "—"}
                    </TableCell>
                    <TableCell>{f.contact ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={f.estActif ? "success" : "danger"}>
                          {f.estActif ? "Actif" : "Inactif"}
                        </Badge>
                        {f.estBaptise ? <Badge variant="outline">Baptisé</Badge> : null}
                      </div>
                    </TableCell>
                    {canEdit ? (
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" size="sm" variant="outline" asChild>
                            <Link to={`/fideles/${f.id}/edit`}>Modifier</Link>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => onDelete(f.id)}
                          >
                            Supprimer
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>
              Page {page} / {data.meta.totalPages} — {data.meta.total} membres
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Précédent
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Suivant
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
