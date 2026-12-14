import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { roleCan } from "@/api/client";
import { AuthImage } from "@/components/AuthImage";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateFR, formatFCFA } from "@/lib/utils";

type FideleDetail = {
  id: number;
  codeMembre: string;
  categorie: "ECOLE_DIMANCHE" | "ADULTE";
  nomPrenoms: string;
  genre: string;
  contact?: string | null;
  email?: string | null;
  dateNaissance?: string | null;
  statutFamilialEnfant?: "ORPHELIN" | "A_UN_OU_DEUX_PARENTS" | null;
  orphelinDetail?: string | null;
  classeEcoleDimanche?: string | null;
  responsableClasse?: string | null;
  parentNomTuteur?: string | null;
  parentContact?: string | null;
  parentAdresse?: string | null;
  lieuNaissance?: string | null;
  profession?: string | null;
  statutProfessionnel?: string | null;
  domaineActivite?: string | null;
  statutMatrimonial?: string | null;
  famille?: string | null;
  familleNucleaireNom?: string | null;
  estBaptise: boolean;
  anneeBapteme?: number | null;
  activiteReligieuse1?: string | null;
  activiteReligieuse2?: string | null;
  ancienneCommunaute?: string | null;
  ancienneteCma?: number | null;
  numeroCarte?: string | null;
  lieuResidence?: string | null;
  zone?: string | null;
  photoUrl?: string | null;
  adresseComplete?: string | null;
  niveauEtudes?: string | null;
  groupeCellule?: string | null;
  responsabilite?: string | null;
  dateAdhesion?: string | null;
  estActif: boolean;
  notes?: string | null;
  user?: { role: string } | null;
  departements: {
    role?: string | null;
    departement: { nom: string; type: string };
  }[];
  presences: { id: number; present: boolean; culte: { titre: string; date: string } }[];
  cotisations: {
    id: number;
    mois: number;
    annee: number;
    montant: number;
    statut: string;
  }[];
  cotisationsMoisson?: {
    id: number;
    montantAttendu: number;
    montantPaye: number;
    statut: string;
    datePaiement?: string | null;
    notes?: string | null;
    campagne: { id: number; titre: string; annee: number };
  }[];
  statutMoisson?: {
    montantTotal: number;
    montantPaye: number;
    resteAPayer: number;
    statut: string;
  };
  dons: { id: number; montant: number; objet?: string | null; date: string }[];
};

export function FideleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = roleCan(user?.role, ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE", "RESPONSABLE"]);
  const [f, setF] = useState<FideleDetail | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await api.get(`/fideles/${id}`);
      setF(data);
    })();
  }, [id]);

  const toggleActif = async () => {
    if (!f || !canEdit) return;
    await api.put(`/fideles/${f.id}`, { estActif: !f.estActif });
    setF({ ...f, estActif: !f.estActif });
  };

  if (!f) return <p className="text-muted-foreground">Chargement…</p>;

  const totalPres = f.presences.length;
  const presents = f.presences.filter((p) => p.present).length;
  const taux = totalPres > 0 ? Math.round((presents / totalPres) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex gap-4">
          {f.photoUrl ? (
            <AuthImage
              src={f.photoUrl}
              alt=""
              className="h-24 w-24 rounded-lg object-cover ring-2 ring-cma-gold/50"
            />
          ) : (
            <div className="h-24 w-24 rounded-lg bg-muted" />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold text-cma-navy">{f.nomPrenoms}</h2>
              {f.user ? <Badge variant="gold">{f.user.role}</Badge> : null}
            </div>
            <p className="text-sm text-muted-foreground">{f.codeMembre}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant={f.estActif ? "success" : "danger"}>
                {f.estActif ? "Actif" : "Inactif"}
              </Badge>
              {f.estBaptise ? <Badge>Baptisé</Badge> : null}
              {f.statutMoisson && f.statutMoisson.statut !== "Aucun engagement" ? (
                <Badge
                  variant={
                    f.statutMoisson.statut === "Soldé"
                      ? "success"
                      : f.statutMoisson.statut === "Non soldé"
                        ? "danger"
                        : "gold"
                  }
                >
                  Moisson : {f.statutMoisson.statut}
                </Badge>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <>
              <Button variant="outline" onClick={() => navigate(`/fideles/${f.id}/edit`)}>
                Modifier
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                Imprimer fiche
              </Button>
              <Button variant="destructive" onClick={toggleActif}>
                {f.estActif ? "Désactiver" : "Réactiver"}
              </Button>
            </>
          ) : null}
          <Button variant="ghost" asChild>
            <Link to="/fideles">Retour liste</Link>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="identite">
        <TabsList>
          <TabsTrigger value="identite">Identité</TabsTrigger>
          <TabsTrigger value="ministere">Ministère</TabsTrigger>
          <TabsTrigger value="presences">Présences</TabsTrigger>
          <TabsTrigger value="finances">Finances</TabsTrigger>
        </TabsList>
        <TabsContent value="identite" className="space-y-2 rounded-lg border border-border bg-white p-4 text-sm">
          <dl className="grid gap-2 sm:grid-cols-2">
            <Dt label="Genre" v={f.genre} />
            <Dt
              label="Catégorie"
              v={f.categorie === "ECOLE_DIMANCHE" ? "École du Dimanche" : "Adulte"}
            />
            <Dt label="Contact" v={f.contact} />
            <Dt label="Email" v={f.email} />
            <Dt label="Naissance" v={formatDateFR(f.dateNaissance)} />
            <Dt label="Statut familial enfant" v={f.statutFamilialEnfant} />
            <Dt label="Détail orphelin" v={f.orphelinDetail} />
            <Dt label="Classe École du Dimanche" v={f.classeEcoleDimanche} />
            <Dt label="Responsable de classe" v={f.responsableClasse} />
            <Dt label="Parent/Tuteur" v={f.parentNomTuteur} />
            <Dt label="Contact parent/tuteur" v={f.parentContact} />
            <Dt label="Adresse parent/tuteur" v={f.parentAdresse} />
            <Dt label="Lieu naissance" v={f.lieuNaissance} />
            <Dt label="Profession" v={f.profession} />
            <Dt label="Statut pro." v={f.statutProfessionnel} />
            <Dt label="Domaine" v={f.domaineActivite} />
            <Dt label="Matrimonial" v={f.statutMatrimonial} />
            <Dt label="Famille" v={f.famille} />
            {f.famille === "Famille nucléaire" || f.familleNucleaireNom ? (
              <Dt
                label="Famille nucléaire (Nom et prénoms)"
                v={f.familleNucleaireNom}
              />
            ) : null}
            <Dt label="Année baptême" v={f.anneeBapteme?.toString()} />
            <Dt label="N° carte" v={f.numeroCarte} />
            <Dt label="Résidence" v={f.lieuResidence} />
            <Dt label="Zone" v={f.zone} />
            <Dt label="Adresse" v={f.adresseComplete} />
            <Dt label="Niveau études" v={f.niveauEtudes} />
            <Dt label="Cellule" v={f.groupeCellule} />
            <Dt label="Adhésion" v={formatDateFR(f.dateAdhesion)} />
            <Dt label="Notes" v={f.notes} />
          </dl>
        </TabsContent>
        <TabsContent value="ministere" className="space-y-4 rounded-lg border border-border bg-white p-4 text-sm">
          <div>
            <p className="font-medium text-cma-navy">Activités religieuses</p>
            <p>{f.activiteReligieuse1 ?? "—"}</p>
            <p>{f.activiteReligieuse2 ?? ""}</p>
            <p className="mt-2 text-muted-foreground">
              Ancienne communauté : {f.ancienneCommunaute ?? "—"} · Ancienneté CMA :{" "}
              {f.ancienneteCma ?? "—"}
            </p>
            <p>Responsabilité : {f.responsabilite ?? "—"}</p>
          </div>
          <div>
            <p className="font-medium text-cma-navy">Départements</p>
            <ul className="list-disc pl-5">
              {f.departements.map((d) => (
                <li key={d.departement.nom}>
                  {d.departement.nom}
                  {d.role ? ` — ${d.role}` : ""}
                </li>
              ))}
            </ul>
          </div>
        </TabsContent>
        <TabsContent value="presences" className="rounded-lg border border-border bg-white p-4">
          <p className="mb-2 text-sm text-muted-foreground">
            Taux sur l’historique affiché : {taux}% ({presents}/{totalPres})
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Culte</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Présent</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {f.presences.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.culte.titre}</TableCell>
                  <TableCell>{formatDateFR(p.culte.date)}</TableCell>
                  <TableCell>{p.present ? "Oui" : "Non"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="finances" className="space-y-6 rounded-lg border border-border bg-white p-4">
          <div className="space-y-3 rounded-lg border border-cma-gold/40 bg-amber-50/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-cma-navy">Statut Moisson</p>
              <Badge
                variant={
                  f.statutMoisson?.statut === "Soldé"
                    ? "success"
                    : f.statutMoisson?.statut === "Non soldé"
                      ? "danger"
                      : "gold"
                }
              >
                {f.statutMoisson?.statut ?? "Aucun engagement"}
              </Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border bg-white p-3">
                <p className="text-xs text-muted-foreground">Montant total</p>
                <p className="text-base font-bold text-cma-navy">
                  {formatFCFA(f.statutMoisson?.montantTotal ?? 0)}
                </p>
              </div>
              <div className="rounded-md border bg-white p-3">
                <p className="text-xs text-muted-foreground">Montant payé</p>
                <p className="text-base font-bold text-emerald-700">
                  {formatFCFA(f.statutMoisson?.montantPaye ?? 0)}
                </p>
              </div>
              <div className="rounded-md border bg-white p-3">
                <p className="text-xs text-muted-foreground">Reste à payer</p>
                <p className="text-base font-bold text-amber-700">
                  {formatFCFA(f.statutMoisson?.resteAPayer ?? 0)}
                </p>
              </div>
            </div>
            {(f.cotisationsMoisson ?? []).length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campagne</TableHead>
                    <TableHead>Montant total</TableHead>
                    <TableHead>Montant payé</TableHead>
                    <TableHead>Reste à payer</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Dernier versement</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(f.cotisationsMoisson ?? []).map((cm) => (
                    <TableRow key={cm.id}>
                      <TableCell>
                        {cm.campagne.titre} ({cm.campagne.annee})
                      </TableCell>
                      <TableCell>{formatFCFA(cm.montantAttendu)}</TableCell>
                      <TableCell className="font-medium text-emerald-700">
                        {formatFCFA(cm.montantPaye)}
                      </TableCell>
                      <TableCell className="font-medium text-amber-700">
                        {formatFCFA(Math.max(0, cm.montantAttendu - cm.montantPaye))}
                      </TableCell>
                      <TableCell>{cm.statut}</TableCell>
                      <TableCell>{formatDateFR(cm.datePaiement)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
          </div>
          <div>
            <p className="mb-2 font-medium text-cma-navy">Cotisations</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Période</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {f.cotisations.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      {c.mois}/{c.annee}
                    </TableCell>
                    <TableCell>{formatFCFA(c.montant)}</TableCell>
                    <TableCell>{c.statut}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div>
            <p className="mb-2 font-medium text-cma-navy">Dons</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Objet</TableHead>
                  <TableHead>Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {f.dons.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>{formatDateFR(d.date)}</TableCell>
                    <TableCell>{d.objet ?? "—"}</TableCell>
                    <TableCell>{formatFCFA(d.montant)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Dt({ label, v }: { label: string; v?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{v && v !== "" ? v : "—"}</dd>
    </div>
  );
}
