import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { roleCan, ROLES_CULTES_GESTION, ROLES_FINANCES_GESTION } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateFR, formatFCFA } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type CulteD = {
  id: number;
  titre: string;
  date: string;
  predicateur?: string | null;
  dirigeant?: string | null;
  nbPresents?: number | null;
  nbVisiteurs?: number | null;
  presences: { fideleId: number; present: boolean; fidele: { nomPrenoms: string } }[];
  offrandes: { id: number; montant: number; type: string }[];
};

export function CulteDetailPage() {
  const { user } = useAuth();
  const canEditCulte = roleCan(user?.role, ROLES_CULTES_GESTION);
  const canFinance = roleCan(user?.role, ROLES_FINANCES_GESTION);
  const { id } = useParams();
  const [c, setC] = useState<CulteD | null>(null);
  const [montant, setMontant] = useState("");
  const [typeOff, setTypeOff] = useState("ORDINAIRE");
  const [predicateur, setPredicateur] = useState("");
  const [dirigeant, setDirigeant] = useState("");
  const [nbPresents, setNbPresents] = useState("");
  const [nbVisiteurs, setNbVisiteurs] = useState("");

  const load = async () => {
    if (!id) return;
    const { data } = await api.get(`/cultes/${id}`);
    setC(data);
    setPredicateur(data.predicateur ?? "");
    setDirigeant(data.dirigeant ?? "");
    setNbPresents(
      data.nbPresents === null || data.nbPresents === undefined ? "" : String(data.nbPresents)
    );
    setNbVisiteurs(
      data.nbVisiteurs === null || data.nbVisiteurs === undefined ? "" : String(data.nbVisiteurs)
    );
  };

  useEffect(() => {
    load();
  }, [id]);

  const addOffrande = async () => {
    if (!id || !montant) return;
    await api.post("/finances/offrandes", {
      culteId: Number(id),
      montant: Number(montant),
      type: typeOff,
    });
    setMontant("");
    load();
  };

  const saveInfosCulte = async () => {
    if (!id) return;
    await api.patch(`/cultes/${id}`, {
      predicateur: predicateur || null,
      dirigeant: dirigeant || null,
      nbPresents: nbPresents ? Number(nbPresents) : null,
      nbVisiteurs: nbVisiteurs ? Number(nbVisiteurs) : null,
    });
    await load();
  };

  const deleteOffrande = async (offrandeId: number) => {
    await api.delete(`/finances/offrandes/${offrandeId}`);
    await load();
  };

  if (!c) return <p>Chargement…</p>;

  const totalOff = c.offrandes.reduce((s, o) => s + o.montant, 0);
  const nbPresentsAffiche =
    c.nbPresents ?? c.presences.filter((p) => p.present).length;
  const nbVisiteursAffiche = c.nbVisiteurs ?? 0;

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/cultes">← Cultes</Link>
      </Button>
      <div>
        <h2 className="text-2xl font-bold text-cma-navy">{c.titre}</h2>
        <p className="text-muted-foreground">{formatDateFR(c.date)}</p>
      </div>

      {canFinance ? (
      <div>
        <h3 className="mb-2 font-semibold text-cma-navy">Offrandes</h3>
        <p className="mb-2 text-sm">Total : {formatFCFA(totalOff)}</p>
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            type="number"
            className="w-40"
            placeholder="Montant FCFA"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
          />
          <select
            className="h-10 rounded-md border px-2"
            value={typeOff}
            onChange={(e) => setTypeOff(e.target.value)}
          >
            {["ORDINAIRE", "DEDICACE", "PROJET", "MISSION", "SPECIAL"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <Button type="button" onClick={addOffrande}>
            Ajouter
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Montant</TableHead>
              <TableHead className="w-[120px]">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {c.offrandes.map((o) => (
              <TableRow key={o.id}>
                <TableCell>{o.type}</TableCell>
                <TableCell>{formatFCFA(o.montant)}</TableCell>
                <TableCell>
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
            ))}
          </TableBody>
        </Table>
      </div>
      ) : null}

      {canEditCulte ? (
      <div>
        <h3 className="mb-2 font-semibold text-cma-navy">Présences enregistrées</h3>
        <p className="mb-2 text-sm text-muted-foreground">
          Nombre de fidèles présents : {nbPresentsAffiche}
        </p>
        <p className="mb-2 text-sm text-muted-foreground">
          Nombre de visiteurs : {nbVisiteursAffiche}
        </p>
        <div className="mb-4 grid gap-2 md:grid-cols-2">
          <Input
            placeholder="Entrer le nom du prédicateur"
            value={predicateur}
            onChange={(e) => setPredicateur(e.target.value)}
          />
          <Input
            placeholder="Entrer le nom du dirigeant"
            value={dirigeant}
            onChange={(e) => setDirigeant(e.target.value)}
          />
          <Input
            type="number"
            min={0}
            placeholder="Ajouter le nombre de fidèles présents"
            value={nbPresents}
            onChange={(e) => setNbPresents(e.target.value)}
          />
          <Input
            type="number"
            min={0}
            placeholder="Nombre de visiteurs"
            value={nbVisiteurs}
            onChange={(e) => setNbVisiteurs(e.target.value)}
          />
          <Button type="button" className="md:col-span-2" onClick={saveInfosCulte}>
            Enregistrer les informations de présence
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fidèle</TableHead>
              <TableHead>Présent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {c.presences.map((p) => (
              <TableRow key={p.fideleId}>
                <TableCell>{p.fidele.nomPrenoms}</TableCell>
                <TableCell>{p.present ? "Oui" : "Non"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      ) : null}
    </div>
  );
}
