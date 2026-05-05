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

export function FidelesPage() {
  const { user } = useAuth();
  const canEdit = roleCan(user?.role, ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE"]);
  const canImport = roleCan(user?.role, ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE"]);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ data: FideleRow[]; meta: { total: number; totalPages: number } } | null>(null);

  const load = async (p = page, q = search) => {
    const { data: res } = await api.get("/fideles", {
      params: { page: p, limit: 20, search: q || undefined },
    });
    setData(res);
  };

  useEffect(() => {
    load(page, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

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
  };

  if (!roleCan(user?.role, ROLES_FIDELES)) {
    return <p className="text-muted-foreground">Accès non autorisé.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Fidèles</h2>
          <p className="text-sm text-muted-foreground">Membres de l’église</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImport ? (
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
          ) : null}
          {canEdit ? (
            <Button variant="gold" asChild>
              <Link to="/fideles/nouveau">Nouveau fidèle</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <form onSubmit={onSearch} className="flex gap-2 max-w-md">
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
          <div className="rounded-md border border-border bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Photo</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead>Genre</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Activité</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Statut</TableHead>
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
