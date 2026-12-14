import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { AuthImage } from "@/components/AuthImage";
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
import { roleCan, ROLES_FIDELES, ROLES_EDIT_FIDELES } from "@/api/client";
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
  statutMoisson?: {
    montantTotal: number;
    montantPaye: number;
    resteAPayer: number;
    statut: string;
  };
};

type CotisationDetail = {
  id: number;
  montantAttendu: number;
  montantPaye: number;
  statut: string;
  datePaiement?: string | null;
  campagne?: { annee: number; titre: string } | null;
};

function formatMontant(n: number) {
  return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
}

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
  const canEdit = roleCan(user?.role, ROLES_EDIT_FIDELES);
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
  const [cotisationFidele, setCotisationFidele] = useState<FideleRow | null>(null);
  const [cotisationDetails, setCotisationDetails] = useState<CotisationDetail[]>([]);
  const [cotisationLoading, setCotisationLoading] = useState(false);

  const openCotisationModal = async (f: FideleRow) => {
    setCotisationFidele(f);
    setCotisationDetails([]);
    setCotisationLoading(true);
    try {
      const { data: detail } = await api.get(`/fideles/${f.id}`);
      setCotisationDetails(detail?.cotisationsMoisson ?? []);
    } catch {
      setCotisationDetails([]);
    } finally {
      setCotisationLoading(false);
    }
  };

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
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      {f.photoUrl ? (
                        <AuthImage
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
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openCotisationModal(f)}
                        >
                          Cotisation
                        </Button>
                        {canEdit ? (
                          <>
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
                          </>
                        ) : null}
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

      {cotisationFidele ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCotisationFidele(null)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-cma-navy">
                  Évolution de la cotisation
                </h2>
                <p className="text-sm text-muted-foreground">
                  {cotisationFidele.nomPrenoms} ({cotisationFidele.codeMembre})
                </p>
              </div>
              <Badge
                variant={
                  cotisationFidele.statutMoisson?.statut === "Soldé"
                    ? "success"
                    : cotisationFidele.statutMoisson?.statut === "Non soldé"
                      ? "danger"
                      : "outline"
                }
              >
                {cotisationFidele.statutMoisson?.statut ?? "Aucun engagement"}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-md border bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">Montant total</p>
                <p className="mt-1 text-base font-semibold text-cma-navy">
                  {formatMontant(cotisationFidele.statutMoisson?.montantTotal ?? 0)}
                </p>
              </div>
              <div className="rounded-md border bg-emerald-50/60 p-3">
                <p className="text-xs text-muted-foreground">Montant payé</p>
                <p className="mt-1 text-base font-semibold text-emerald-700">
                  {formatMontant(cotisationFidele.statutMoisson?.montantPaye ?? 0)}
                </p>
              </div>
              <div className="rounded-md border bg-amber-50/60 p-3">
                <p className="text-xs text-muted-foreground">Reste à payer</p>
                <p className="mt-1 text-base font-semibold text-amber-700">
                  {formatMontant(cotisationFidele.statutMoisson?.resteAPayer ?? 0)}
                </p>
              </div>
            </div>

            {(cotisationFidele.statutMoisson?.montantTotal ?? 0) > 0 ? (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>Progression</span>
                  <span>
                    {Math.min(
                      100,
                      Math.round(
                        ((cotisationFidele.statutMoisson?.montantPaye ?? 0) /
                          (cotisationFidele.statutMoisson?.montantTotal ?? 1)) *
                          100
                      )
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((cotisationFidele.statutMoisson?.montantPaye ?? 0) /
                            (cotisationFidele.statutMoisson?.montantTotal ?? 1)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}

            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-cma-navy">
                Détail par campagne
              </p>
              {cotisationLoading ? (
                <p className="text-sm text-muted-foreground">Chargement…</p>
              ) : cotisationDetails.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Aucune cotisation enregistrée pour ce fidèle.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-md border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Campagne</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-right">Payé</th>
                        <th className="px-3 py-2 text-right">Reste</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {cotisationDetails.map((c) => {
                        const attendu = Number(c.montantAttendu ?? 0);
                        const paye = Number(c.montantPaye ?? 0);
                        const reste = Math.max(0, attendu - paye);
                        return (
                          <tr key={c.id}>
                            <td className="px-3 py-2 font-medium">
                              {c.campagne
                                ? `${c.campagne.titre} (${c.campagne.annee})`
                                : "Moisson"}
                            </td>
                            <td className="px-3 py-2 text-right">{formatMontant(attendu)}</td>
                            <td className="px-3 py-2 text-right text-emerald-700">
                              {formatMontant(paye)}
                            </td>
                            <td className="px-3 py-2 text-right text-amber-700">
                              {formatMontant(reste)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCotisationFidele(null)}
              >
                Fermer
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
