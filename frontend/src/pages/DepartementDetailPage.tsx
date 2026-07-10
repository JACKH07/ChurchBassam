import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import api, { roleCan, ROLES_EDIT_FIDELES } from "@/api/client";
import { useAuth } from "@/store/auth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MembreRow = {
  fideleId: number;
  role?: string | null;
  estResponsable?: boolean;
  fidele: {
    id: number;
    codeMembre: string;
    nomPrenoms: string;
    contact?: string | null;
    genre?: string;
    estActif?: boolean;
  };
};

type DeptInfo = {
  id: number;
  nom: string;
  responsableId: number | null;
  responsable: {
    id: number;
    nomPrenoms: string;
    codeMembre: string;
    contact?: string | null;
  } | null;
};

export function DepartementDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canManage = roleCan(user?.role, [
    "SUPER_ADMIN",
    "PASTEUR",
    "SECRETAIRE",
    "RESPONSABLE",
  ]);
  const canInscrire = roleCan(user?.role, ROLES_EDIT_FIDELES);

  const [dept, setDept] = useState<DeptInfo | null>(null);
  const [membres, setMembres] = useState<MembreRow[]>([]);
  const [search, setSearch] = useState("");
  const [candidates, setCandidates] = useState<
    { id: number; nomPrenoms: string; codeMembre: string; contact?: string | null }[]
  >([]);
  const [selected, setSelected] = useState<{
    id: number;
    nomPrenoms: string;
    codeMembre: string;
  } | null>(null);
  const [roleInDept, setRoleInDept] = useState("Membre");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [searching, setSearching] = useState(false);

  const load = async () => {
    if (!id) return;
    const { data } = await api.get(`/departements/${id}/membres`);
    // Compat : ancienne API = tableau, nouvelle = { departement, membres }
    if (Array.isArray(data)) {
      setMembres(data);
      setDept(null);
    } else {
      setDept(data.departement);
      setMembres(data.membres ?? []);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!canManage || !id || search.trim().length < 2) {
      setCandidates([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get(`/departements/${id}/candidats`, {
          params: { search: search.trim() },
        });
        if (!cancelled) setCandidates(data.data ?? []);
      } catch {
        if (!cancelled) setCandidates([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [search, canManage, id]);

  const addExisting = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !selected) {
      setError("Choisissez un fidèle dans la liste de résultats.");
      return;
    }
    setError(null);
    setAdding(true);
    try {
      await api.post(`/departements/${id}/membres`, {
        fideleId: selected.id,
        role: roleInDept || "Membre",
      });
      setSelected(null);
      setSearch("");
      setCandidates([]);
      setRoleInDept("Membre");
      await load();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response
        ?.data?.message;
      setError(msg ?? "Impossible d’ajouter le membre.");
    } finally {
      setAdding(false);
    }
  };

  const removeMembre = async (fideleId: number) => {
    if (!id) return;
    if (!window.confirm("Retirer ce membre du département ?")) return;
    setError(null);
    try {
      await api.delete(`/departements/${id}/membres/${fideleId}`);
      await load();
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response
        ?.data?.message;
      setError(msg ?? "Impossible de retirer le membre.");
    }
  };

  const responsable =
    dept?.responsable ??
    membres.find((m) => m.estResponsable)?.fidele ??
    null;

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/departements">← Départements</Link>
      </Button>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">
            {dept?.nom ?? "Membres du département"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {membres.length} membre(s) — le responsable apparaît en tête
          </p>
        </div>
        {canInscrire && id ? (
          <Button asChild className="bg-cma-navy hover:bg-cma-navy/90">
            <Link to={`/fideles/nouveau?departementId=${id}`}>
              Inscrire un nouveau membre
            </Link>
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {/* Responsable en tête */}
      <Card className="border-cma-gold/40 bg-gradient-to-r from-cma-gold/10 to-white">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-cma-navy">
            <Badge className="bg-cma-gold text-cma-navy hover:bg-cma-gold">Responsable</Badge>
            À la tête du département
          </CardTitle>
        </CardHeader>
        <CardContent>
          {responsable ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-bold text-cma-navy">{responsable.nomPrenoms}</p>
                <p className="text-sm text-muted-foreground">
                  {responsable.codeMembre}
                  {responsable.contact ? ` · ${responsable.contact}` : ""}
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to={`/fideles/${responsable.id}`}>Voir la fiche</Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Aucun responsable nommé. Le super admin peut le définir dans Paramètres
              (création d’un compte Responsable) ou en éditant le département.
            </p>
          )}
        </CardContent>
      </Card>

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ajouter un fidèle existant</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addExisting} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2 sm:col-span-2">
                  <Label>Rechercher un fidèle</Label>
                  <Input
                    placeholder="Nom ou code (min. 2 caractères)…"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setSelected(null);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Tapez un nom, cliquez sur un résultat, puis sur Ajouter.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Rôle dans le département</Label>
                  <Input
                    value={roleInDept}
                    onChange={(e) => setRoleInDept(e.target.value)}
                    placeholder="Membre"
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={!selected || adding} className="w-full sm:w-auto">
                    {adding ? "Ajout…" : "Ajouter"}
                  </Button>
                </div>
              </div>

              {selected ? (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-cma-navy/20 bg-cma-navy/5 px-3 py-2 text-sm">
                  <span className="font-medium text-cma-navy">
                    Sélectionné : {selected.nomPrenoms} ({selected.codeMembre})
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelected(null)}
                  >
                    Changer
                  </Button>
                </div>
              ) : null}

              {search.trim().length >= 2 ? (
                <div className="max-h-48 overflow-y-auto rounded-md border bg-white">
                  {searching ? (
                    <p className="px-3 py-3 text-sm text-muted-foreground">Recherche…</p>
                  ) : candidates.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-muted-foreground">
                      Aucun fidèle trouvé (ou déjà membre de ce département).
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {candidates.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-cma-navy/5 ${
                              selected?.id === c.id ? "bg-cma-navy/10" : ""
                            }`}
                            onClick={() =>
                              setSelected({
                                id: c.id,
                                nomPrenoms: c.nomPrenoms,
                                codeMembre: c.codeMembre,
                              })
                            }
                          >
                            <span className="font-medium text-cma-navy">{c.nomPrenoms}</span>
                            <span className="text-muted-foreground">{c.codeMembre}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="overflow-x-auto rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Nom</TableHead>
              <TableHead>Rôle</TableHead>
              {canManage ? <TableHead className="text-right">Action</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {membres.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canManage ? 4 : 3} className="py-8 text-center text-muted-foreground">
                  Aucun membre pour l’instant.
                </TableCell>
              </TableRow>
            ) : (
              membres.map((m) => (
                <TableRow
                  key={m.fidele.id}
                  className={m.estResponsable ? "bg-cma-gold/5" : undefined}
                >
                  <TableCell>
                    <Link className="text-cma-navy underline" to={`/fideles/${m.fidele.id}`}>
                      {m.fidele.codeMembre}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">
                    {m.fidele.nomPrenoms}
                    {m.estResponsable ? (
                      <Badge variant="outline" className="ml-2 border-cma-gold text-cma-navy">
                        Responsable
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>{m.role ?? (m.estResponsable ? "Responsable" : "—")}</TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      {!m.estResponsable ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void removeMembre(m.fidele.id)}
                        >
                          Retirer
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
