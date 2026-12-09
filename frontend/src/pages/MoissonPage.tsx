import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import api, { canAccessMoisson, canViewMoissonGlobal } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const FAMILLES = [
  "Famille Esther",
  "Famille Daniel",
  "Famille Salomon",
  "Famille Joseph",
  "Famille Juda",
  "Famille Néhémie",
  "Famille Abraham",
  "Famille Noé",
  "Famille Déborah",
  "Famille nucléaire",
];

type Campagne = {
  id: number;
  annee: number;
  titre: string;
  theme?: string | null;
  objectifGlobal: number;
  dateDebut?: string | null;
  dateFin?: string | null;
  estActive: boolean;
  _count?: { cotisations: number };
};

type FamilleAgg = {
  famille: string;
  totalAttendu: number;
  totalPaye: number;
  nb: number;
};

type ZoneAgg = {
  zone: string;
  totalAttendu: number;
  totalPaye: number;
  nb: number;
};

type MembreAgg = {
  fideleId: number;
  nomPrenoms: string;
  codeMembre: string;
  famille: string | null;
  totalAttendu: number;
  totalPaye: number;
};

type OverviewResponse = {
  campagnes: Campagne[];
  campagneActive: Campagne | null;
  kpi: {
    objectifGlobal: number;
    totalAttendu: number;
    totalPaye: number;
    resteAPayer: number;
    tauxRealisationPct: number;
    nbCotisations: number;
    nbPayees: number;
    nbEnAttente: number;
    nbMembresContributeurs: number;
    nbFamillesContributrices: number;
  };
  parFamille: FamilleAgg[];
  parZone: ZoneAgg[];
  topMembres: MembreAgg[];
};

type CotisationRow = {
  id: number;
  campagneId: number;
  typeContributeur: "MEMBRE" | "FAMILLE";
  famille?: string | null;
  familleNucleaireNom?: string | null;
  montantAttendu: number;
  montantPaye: number;
  resteAPayer?: number;
  statut: "PAYE" | "EN_ATTENTE" | "RETARD";
  datePaiement?: string | null;
  notes?: string | null;
  campagne: { id: number; titre: string; annee: number };
  fidele?: {
    id: number;
    nomPrenoms: string;
    codeMembre: string;
    dateNaissance?: string | null;
    famille?: string | null;
    familleNucleaireNom?: string | null;
    zone?: string | null;
  } | null;
};

type CotisationsResponse = {
  data: CotisationRow[];
  resume: {
    totalAttendu: number;
    totalPaye: number;
    resteAPayer: number;
    nbCotisations: number;
  };
  parFamille: FamilleAgg[];
};

type DashboardResponse = {
  campagne: { id: number; titre: string; annee: number; objectifGlobal: number } | null;
  resume: {
    totalAttendu: number;
    totalPaye: number;
    resteAPayer: number;
    nbCotisations: number;
    nbSoldees: number;
    nbEnCours: number;
    nbNonSoldees: number;
    tauxRecouvrementPct: number;
    parFamille: {
      famille: string;
      totalAttendu: number;
      totalPaye: number;
      resteAPayer: number;
      nb: number;
    }[];
    parType: {
      type: string;
      totalAttendu: number;
      totalPaye: number;
      resteAPayer: number;
      nb: number;
    }[];
  };
};

type FideleOption = {
  id: number;
  nomPrenoms: string;
  codeMembre: string;
  dateNaissance?: string | null;
  famille?: string | null;
  familleNucleaireNom?: string | null;
};

type ParticipantRow = {
  id: number;
  campagneId?: number | null;
  nom: string;
  prenom: string;
  titre: string;
  eglise: string;
  createdAt: string;
};

function labelFamille(famille?: string | null, nucleaire?: string | null): string {
  if (!famille) return "—";
  if (famille === "Famille nucléaire" && nucleaire) {
    return `Famille nucléaire — ${nucleaire}`;
  }
  return famille;
}

export function MoissonPage() {
  const { user } = useAuth();
  const hasAccess = canAccessMoisson(user);
  const isGlobal = canViewMoissonGlobal(user);

  const [campagnes, setCampagnes] = useState<Campagne[]>([]);
  const [selectedCampagneId, setSelectedCampagneId] = useState<string>("");
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [cotisationsRes, setCotisationsRes] = useState<CotisationsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Filtres cotisations
  const [filterType, setFilterType] = useState("");
  const [filterFamille, setFilterFamille] = useState("");
  const [filterStatut, setFilterStatut] = useState("");
  const [filterSearch, setFilterSearch] = useState("");

  // Formulaire nouvelle campagne (vue globale)
  const [campAnnee, setCampAnnee] = useState(String(new Date().getFullYear()));
  const [campTitre, setCampTitre] = useState("");
  const [campTheme, setCampTheme] = useState("");
  const [campObjectif, setCampObjectif] = useState("");

  // Formulaire Moisson (nom, prénom, titre, église)
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);
  const [partNom, setPartNom] = useState("");
  const [partPrenom, setPartPrenom] = useState("");
  const [partTitre, setPartTitre] = useState("");
  const [partEglise, setPartEglise] = useState("");

  // Formulaire nouvelle cotisation (vue globale + trésorier)
  const [cotType, setCotType] = useState<"MEMBRE" | "FAMILLE">("MEMBRE");
  const [fideleSearch, setFideleSearch] = useState("");
  const [fideleOptions, setFideleOptions] = useState<FideleOption[]>([]);
  const [cotFideleId, setCotFideleId] = useState("");
  const [cotFamille, setCotFamille] = useState("");
  const [cotFamilleNucleaire, setCotFamilleNucleaire] = useState("");
  const [cotAttendu, setCotAttendu] = useState("");
  const [cotPaye, setCotPaye] = useState("");
  const [cotStatut, setCotStatut] = useState<"PAYE" | "EN_ATTENTE" | "RETARD">("PAYE");
  const [cotNotes, setCotNotes] = useState("");

  // Mise à jour rapide du versement d’un fidèle (Trésorier)
  const [editTarget, setEditTarget] = useState<{
    fideleId: number;
    campagneId: number;
    nomPrenoms: string;
    dateNaissance?: string | null;
    montantAttenduActuel: number;
    montantPayeActuel: number;
  } | null>(null);
  const [versAttendu, setVersAttendu] = useState("");
  const [versMontant, setVersMontant] = useState("");
  const [versMode, setVersMode] = useState<"AJOUT" | "REMPLACER">("AJOUT");
  const [versNotes, setVersNotes] = useState("");
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadCampagnes = useCallback(async () => {
    const { data } = await api.get<Campagne[]>("/moisson/campagnes");
    setCampagnes(data ?? []);
    if (!selectedCampagneId && data?.length) {
      const active = data.find((c) => c.estActive) ?? data[0];
      setSelectedCampagneId(String(active.id));
    }
  }, [selectedCampagneId]);

  const loadOverview = useCallback(async () => {
    if (!isGlobal) return;
    const { data } = await api.get<OverviewResponse>("/moisson/overview", {
      params: selectedCampagneId ? { campagneId: selectedCampagneId } : undefined,
    });
    setOverview(data);
  }, [isGlobal, selectedCampagneId]);

  const loadParticipants = useCallback(async () => {
    if (!isGlobal) return;
    const { data } = await api.get<ParticipantRow[]>("/moisson/participants", {
      params: selectedCampagneId ? { campagneId: selectedCampagneId } : undefined,
    });
    setParticipants(data ?? []);
  }, [isGlobal, selectedCampagneId]);

  const loadCotisations = useCallback(async () => {
    const [{ data }, { data: dash }] = await Promise.all([
      api.get<CotisationsResponse>("/moisson/cotisations", {
        params: {
          campagneId: selectedCampagneId || undefined,
          typeContributeur: filterType || undefined,
          famille: filterFamille || undefined,
          statut: filterStatut || undefined,
          search: filterSearch.trim() || undefined,
        },
      }),
      api.get<DashboardResponse>("/moisson/dashboard", {
        params: { campagneId: selectedCampagneId || undefined },
      }),
    ]);
    setCotisationsRes(data);
    setDashboard(dash);
  }, [selectedCampagneId, filterType, filterFamille, filterStatut, filterSearch]);

  useEffect(() => {
    if (!hasAccess) return;
    loadCampagnes().catch(() => setError("Impossible de charger les campagnes Moisson."));
  }, [hasAccess, loadCampagnes]);

  useEffect(() => {
    if (!hasAccess) return;
    if (isGlobal) {
      loadOverview().catch(() => setError("Impossible de charger la vue globale Moisson."));
      loadParticipants().catch(() => setError("Impossible de charger le formulaire Moisson."));
    }
    loadCotisations().catch(() => setError("Impossible de charger les cotisations Moisson."));
  }, [hasAccess, isGlobal, loadOverview, loadParticipants, loadCotisations]);

  useEffect(() => {
    if (!hasAccess || cotType !== "MEMBRE") return;
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get<{ data: FideleOption[] }>("/moisson/fideles-search", {
          params: { search: fideleSearch.trim() || undefined },
        });
        setFideleOptions(data.data ?? []);
      } catch {
        setFideleOptions([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [hasAccess, cotType, fideleSearch]);

  if (!hasAccess) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="text-cma-navy">Accès restreint</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            L’Espace Moisson est réservé au PCO, au Pasteur, au Secrétaire Général, au Super
            Administrateur (vue globale) et au Trésorier (cotisations des membres et familles).
          </p>
        </CardContent>
      </Card>
    );
  }

  const onCreateCampagne = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.post<Campagne>("/moisson/campagnes", {
        annee: Number(campAnnee),
        titre: campTitre.trim(),
        theme: campTheme.trim() || null,
        objectifGlobal: Number(campObjectif) || 0,
        estActive: true,
      });
      setCampTitre("");
      setCampTheme("");
      setCampObjectif("");
      setSelectedCampagneId(String(data.id));
      setSuccess("Campagne Moisson créée.");
      await loadCampagnes();
      await loadOverview();
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible de créer la campagne.");
    }
  };

  const onDeleteCampagne = async (id: number) => {
    if (!window.confirm("Supprimer cette campagne et ses cotisations associées ?")) return;
    setError(null);
    await api.delete(`/moisson/campagnes/${id}`);
    setSelectedCampagneId("");
    await loadCampagnes();
    await loadOverview();
    await loadCotisations();
  };

  const onCreateCotisation = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!selectedCampagneId) {
      setError("Créez ou sélectionnez d’abord une campagne Moisson.");
      return;
    }
    if (cotType === "MEMBRE" && !cotFideleId) {
      setError("Sélectionnez un membre.");
      return;
    }
    if (cotType === "FAMILLE" && !cotFamille) {
      setError("Sélectionnez une famille.");
      return;
    }
    if (cotFamille === "Famille nucléaire" && !cotFamilleNucleaire.trim()) {
      setError("Renseignez le nom et prénoms pour la famille nucléaire.");
      return;
    }
    try {
      await api.post("/moisson/cotisations", {
        campagneId: Number(selectedCampagneId),
        typeContributeur: cotType,
        fideleId: cotType === "MEMBRE" ? Number(cotFideleId) : null,
        famille: cotFamille || null,
        familleNucleaireNom:
          cotFamille === "Famille nucléaire" ? cotFamilleNucleaire.trim() : null,
        montantAttendu: Number(cotAttendu) || 0,
        montantPaye: Number(cotPaye) || 0,
        statut: cotStatut,
        notes: cotNotes.trim() || null,
      });
      setCotFideleId("");
      setCotFamille("");
      setCotFamilleNucleaire("");
      setCotAttendu("");
      setCotPaye("");
      setCotNotes("");
      setSuccess("Cotisation Moisson enregistrée.");
      await loadCotisations();
      if (isGlobal) await loadOverview();
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible d’enregistrer la cotisation.");
    }
  };

  const onDeleteCotisation = async (id: number) => {
    if (!window.confirm("Supprimer cette cotisation Moisson ?")) return;
    await api.delete(`/moisson/cotisations/${id}`);
    await loadCotisations();
    if (isGlobal) await loadOverview();
  };

  const openVersementEditor = (c: CotisationRow) => {
    if (!c.fidele) return;
    setEditTarget({
      fideleId: c.fidele.id,
      campagneId: c.campagneId,
      nomPrenoms: c.fidele.nomPrenoms,
      dateNaissance: c.fidele.dateNaissance,
      montantAttenduActuel: c.montantAttendu,
      montantPayeActuel: c.montantPaye,
    });
    setVersAttendu(String(c.montantAttendu));
    setVersMontant("");
    setVersMode("AJOUT");
    setVersNotes(c.notes ?? "");
    setError(null);
    setSuccess(null);
  };

  const onSaveVersement = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError(null);
    setSuccess(null);
    try {
      await api.post("/moisson/cotisations/versement", {
        campagneId: editTarget.campagneId,
        fideleId: editTarget.fideleId,
        montantAttendu: versAttendu !== "" ? Number(versAttendu) : undefined,
        montantVerse: Number(versMontant) || 0,
        mode: versMode,
        notes: versNotes.trim() || null,
      });
      setSuccess(
        `Versement mis à jour pour ${editTarget.nomPrenoms}. Le statut sur son profil a été actualisé.`
      );
      setEditTarget(null);
      await loadCotisations();
      if (isGlobal) await loadOverview();
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible de mettre à jour le versement.");
    }
  };

  const onCreateParticipant = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await api.post("/moisson/participants", {
        campagneId: selectedCampagneId ? Number(selectedCampagneId) : null,
        nom: partNom.trim(),
        prenom: partPrenom.trim(),
        titre: partTitre.trim(),
        eglise: partEglise.trim(),
      });
      setPartNom("");
      setPartPrenom("");
      setPartTitre("");
      setPartEglise("");
      setSuccess("Enregistrement Moisson ajouté.");
      await loadParticipants();
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Impossible d’enregistrer le formulaire.");
    }
  };

  const onDeleteParticipant = async (id: number) => {
    if (!window.confirm("Supprimer cet enregistrement ?")) return;
    await api.delete(`/moisson/participants/${id}`);
    await loadParticipants();
  };

  /** Télécharge le rapport des cotisations avec les filtres actuellement affichés. */
  const telechargerRapport = async (format: "xlsx" | "csv" | "pdf") => {
    setExporting(true);
    setError(null);
    try {
      const { data } = await api.get<Blob>("/moisson/rapport", {
        params: {
          format,
          campagneId: selectedCampagneId || undefined,
          typeContributeur: filterType || undefined,
          famille: filterFamille || undefined,
          statut: filterStatut || undefined,
          search: filterSearch.trim() || undefined,
        },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport-cotisations-moisson-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Impossible de générer le rapport des cotisations Moisson.");
    } finally {
      setExporting(false);
    }
  };

  const cotisationsSection = (
    <div id="rapport-moisson" className="space-y-6">
      {dashboard ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-cma-navy">
              Tableau de bord —{" "}
              {dashboard.campagne
                ? `${dashboard.campagne.titre} (${dashboard.campagne.annee})`
                : "aucune campagne"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {dashboard.campagne && dashboard.campagne.objectifGlobal > 0 ? (
              <p className="text-xs text-muted-foreground">
                Objectif de la campagne : {formatFCFA(dashboard.campagne.objectifGlobal)} —
                encaissé à{" "}
                {Math.min(
                  100,
                  Math.round((dashboard.resume.totalPaye / dashboard.campagne.objectifGlobal) * 100)
                )}{" "}
                %
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">Total attendu</p>
                <p className="mt-1 text-lg font-bold text-cma-navy">
                  {formatFCFA(dashboard.resume.totalAttendu)}
                </p>
              </div>
              <div className="rounded-md border bg-emerald-50/60 p-3">
                <p className="text-xs text-muted-foreground">Total encaissé</p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {formatFCFA(dashboard.resume.totalPaye)}
                </p>
              </div>
              <div className="rounded-md border bg-amber-50/60 p-3">
                <p className="text-xs text-muted-foreground">Reste à payer</p>
                <p className="mt-1 text-lg font-bold text-amber-700">
                  {formatFCFA(dashboard.resume.resteAPayer)}
                </p>
              </div>
              <div className="rounded-md border bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">Taux de recouvrement</p>
                <p className="mt-1 text-lg font-bold text-cma-navy">
                  {dashboard.resume.tauxRecouvrementPct} %
                </p>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${Math.min(100, dashboard.resume.tauxRecouvrementPct)}%` }}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Soldées</p>
                <p className="mt-1 text-lg font-semibold text-emerald-700">
                  {dashboard.resume.nbSoldees}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">En cours</p>
                <p className="mt-1 text-lg font-semibold text-amber-700">
                  {dashboard.resume.nbEnCours}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Non soldées</p>
                <p className="mt-1 text-lg font-semibold text-red-700">
                  {dashboard.resume.nbNonSoldees}
                </p>
              </div>
            </div>

            {dashboard.resume.parType.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {dashboard.resume.parType.map((t) => (
                  <div
                    key={t.type}
                    className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">
                      {t.type === "Famille" ? "Familles" : "Membres"} ({t.nb})
                    </span>
                    <span className="text-muted-foreground">
                      {formatFCFA(t.totalPaye)} / {formatFCFA(t.totalAttendu)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {dashboard.resume.parFamille.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm font-medium text-cma-navy">Répartition par famille</p>
                {dashboard.resume.parFamille.map((f) => {
                  const pct =
                    f.totalAttendu > 0
                      ? Math.min(100, Math.round((f.totalPaye / f.totalAttendu) * 100))
                      : 0;
                  return (
                    <div key={f.famille} className="space-y-1">
                      <div className="flex justify-between gap-2 text-xs">
                        <span className="truncate font-medium">
                          {f.famille} ({f.nb})
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {formatFCFA(f.totalPaye)} / {formatFCFA(f.totalAttendu)} ({pct} %)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total encaissé (filtré)
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold text-cma-navy">
            {formatFCFA(cotisationsRes?.resume.totalPaye ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total attendu
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold text-cma-navy">
            {formatFCFA(cotisationsRes?.resume.totalAttendu ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Reste à payer
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold text-amber-700">
            {formatFCFA(cotisationsRes?.resume.resteAPayer ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Nombre de cotisations
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-bold text-cma-navy">
            {cotisationsRes?.resume.nbCotisations ?? 0}
          </CardContent>
        </Card>
      </div>

      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-base text-cma-navy">
            Enregistrer une cotisation Moisson (Membre ou Famille)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onCreateCotisation} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-2">
              <Label>Type de contributeur</Label>
              <select
                className="flex h-10 w-full rounded-md border border-border px-3"
                value={cotType}
                onChange={(e) => setCotType(e.target.value as "MEMBRE" | "FAMILLE")}
              >
                <option value="MEMBRE">Membre</option>
                <option value="FAMILLE">Famille</option>
              </select>
            </div>

            {cotType === "MEMBRE" ? (
              <>
                <div className="space-y-2">
                  <Label>Rechercher un membre</Label>
                  <Input
                    value={fideleSearch}
                    onChange={(e) => setFideleSearch(e.target.value)}
                    placeholder="Nom ou code membre…"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Membre</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-border px-3"
                    value={cotFideleId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCotFideleId(val);
                      const chosen = fideleOptions.find((f) => String(f.id) === val);
                      if (chosen?.famille) {
                        setCotFamille(chosen.famille);
                        setCotFamilleNucleaire(chosen.familleNucleaireNom ?? "");
                      }
                    }}
                    required
                  >
                    <option value="">Sélectionner un membre</option>
                    {fideleOptions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nomPrenoms} — né(e) le {formatDateFR(f.dateNaissance)} ({f.codeMembre})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}

            <div className="space-y-2">
              <Label>Famille {cotType === "FAMILLE" ? "(obligatoire)" : "(optionnel)"}</Label>
              <select
                className="flex h-10 w-full rounded-md border border-border px-3"
                value={cotFamille}
                onChange={(e) => {
                  const val = e.target.value;
                  setCotFamille(val);
                  if (val !== "Famille nucléaire") setCotFamilleNucleaire("");
                }}
                required={cotType === "FAMILLE"}
              >
                <option value="">Sélectionner une famille</option>
                {FAMILLES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {cotFamille === "Famille nucléaire" ? (
              <div className="space-y-2">
                <Label>Nom et prénoms (Famille nucléaire)</Label>
                <Input
                  value={cotFamilleNucleaire}
                  onChange={(e) => setCotFamilleNucleaire(e.target.value)}
                  placeholder="Ex. Kouassi Jean & Marie"
                  required
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <Label>Montant attendu (FCFA)</Label>
              <Input
                type="number"
                min="0"
                value={cotAttendu}
                onChange={(e) => setCotAttendu(e.target.value)}
                placeholder="Ex. 50000"
              />
            </div>

            <div className="space-y-2">
              <Label>Montant payé (FCFA)</Label>
              <Input
                type="number"
                min="0"
                value={cotPaye}
                onChange={(e) => setCotPaye(e.target.value)}
                placeholder="Ex. 50000"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Statut</Label>
              <select
                className="flex h-10 w-full rounded-md border border-border px-3"
                value={cotStatut}
                onChange={(e) =>
                  setCotStatut(e.target.value as "PAYE" | "EN_ATTENTE" | "RETARD")
                }
              >
                <option value="PAYE">Payé</option>
                <option value="EN_ATTENTE">En attente / Partiel</option>
                <option value="RETARD">En retard</option>
              </select>
            </div>

            <div className="space-y-2 md:col-span-2 xl:col-span-2">
              <Label>Notes</Label>
              <Input
                value={cotNotes}
                onChange={(e) => setCotNotes(e.target.value)}
                placeholder="Référence reçu, remarque…"
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={!selectedCampagneId}>
                Enregistrer la cotisation
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {editTarget ? (
        <Card className="border-cma-gold/60 bg-amber-50/40">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base text-cma-navy">
                Mettre à jour le versement — {editTarget.nomPrenoms}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Date de naissance : {formatDateFR(editTarget.dateNaissance)} · Déjà payé :{" "}
                <strong>{formatFCFA(editTarget.montantPayeActuel)}</strong> sur{" "}
                <strong>{formatFCFA(editTarget.montantAttenduActuel)}</strong>
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditTarget(null)}>
              Fermer
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSaveVersement} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label>Montant total (FCFA)</Label>
                <Input
                  type="number"
                  min="0"
                  value={versAttendu}
                  onChange={(e) => setVersAttendu(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Mode de mise à jour</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-border bg-white px-3 text-sm"
                  value={versMode}
                  onChange={(e) => setVersMode(e.target.value as "AJOUT" | "REMPLACER")}
                >
                  <option value="AJOUT">Ajouter un versement</option>
                  <option value="REMPLACER">Remplacer le total payé</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>
                  {versMode === "AJOUT" ? "Montant versé à ajouter (FCFA)" : "Nouveau montant payé (FCFA)"}
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={versMontant}
                  onChange={(e) => setVersMontant(e.target.value)}
                  placeholder="Ex. 25000"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={versNotes}
                  onChange={(e) => setVersNotes(e.target.value)}
                  placeholder="Reçu, remarque…"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-4 flex gap-2">
                <Button type="submit">Valider le versement</Button>
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-cma-navy">
            Cotisations des membres et familles
          </CardTitle>
          <div className="flex flex-wrap gap-2 pt-2 print:hidden">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={() => telechargerRapport("xlsx")}
            >
              Excel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={() => telechargerRapport("csv")}
            >
              CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={() => telechargerRapport("pdf")}
            >
              PDF
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
              Imprimer
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
            <Input
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="Rechercher membre / famille…"
            />
            <select
              className="flex h-10 w-full rounded-md border border-border px-3 text-sm"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">Tous les types</option>
              <option value="MEMBRE">Membres</option>
              <option value="FAMILLE">Familles</option>
            </select>
            <select
              className="flex h-10 w-full rounded-md border border-border px-3 text-sm"
              value={filterFamille}
              onChange={(e) => setFilterFamille(e.target.value)}
            >
              <option value="">Toutes les familles</option>
              {FAMILLES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <select
              className="flex h-10 w-full rounded-md border border-border px-3 text-sm"
              value={filterStatut}
              onChange={(e) => setFilterStatut(e.target.value)}
            >
              <option value="">Tous les statuts</option>
              <option value="PAYE">Payé</option>
              <option value="EN_ATTENTE">En attente</option>
              <option value="RETARD">Retard</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Nom et prénoms</TableHead>
                  <TableHead>Date de naissance</TableHead>
                  <TableHead>Famille</TableHead>
                  <TableHead>Montant total</TableHead>
                  <TableHead>Montant payé</TableHead>
                  <TableHead>Reste à payer</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(cotisationsRes?.data ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center text-muted-foreground">
                      Aucune cotisation Moisson enregistrée.
                    </TableCell>
                  </TableRow>
                ) : (
                  (cotisationsRes?.data ?? []).map((c) => {
                    const reste =
                      c.resteAPayer ?? Math.max(0, c.montantAttendu - c.montantPaye);
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <Badge variant="outline">
                            {c.typeContributeur === "FAMILLE" ? "Famille" : "Membre"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">
                          {c.fidele ? `${c.fidele.nomPrenoms} (${c.fidele.codeMembre})` : "—"}
                        </TableCell>
                        <TableCell>{formatDateFR(c.fidele?.dateNaissance)}</TableCell>
                        <TableCell>
                          {labelFamille(
                            c.famille ?? c.fidele?.famille,
                            c.familleNucleaireNom ?? c.fidele?.familleNucleaireNom
                          )}
                        </TableCell>
                        <TableCell>{formatFCFA(c.montantAttendu)}</TableCell>
                        <TableCell className="font-semibold text-cma-navy">
                          {formatFCFA(c.montantPaye)}
                        </TableCell>
                        <TableCell className="font-semibold text-amber-700">
                          {formatFCFA(reste)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              c.statut === "PAYE"
                                ? "success"
                                : c.statut === "RETARD"
                                  ? "danger"
                                  : "outline"
                            }
                          >
                            {c.statut}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1 whitespace-nowrap">
                          {c.fidele ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openVersementEditor(c)}
                            >
                              Mettre à jour le versement
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600"
                            onClick={() => onDeleteCotisation(c.id)}
                          >
                            Supprimer
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {(cotisationsRes?.parFamille ?? []).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-cma-navy">
              Récapitulatif des cotisations par famille
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Famille</TableHead>
                  <TableHead>Contributions</TableHead>
                  <TableHead>Attendu</TableHead>
                  <TableHead>Payé</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(cotisationsRes?.parFamille ?? []).map((f) => (
                  <TableRow key={f.famille}>
                    <TableCell className="font-medium">{f.famille}</TableCell>
                    <TableCell>{f.nb}</TableCell>
                    <TableCell>{formatFCFA(f.totalAttendu)}</TableCell>
                    <TableCell className="font-semibold text-cma-navy">
                      {formatFCFA(f.totalPaye)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Espace Moisson</h2>
          <p className="text-sm text-muted-foreground">
            {isGlobal
              ? "Vue globale — suivi des campagnes, objectifs, familles et cotisations."
              : "Vue Trésorerie — suivi des cotisations Moisson des membres et familles."}
          </p>
        </div>
        {campagnes.length > 0 ? (
          <div className="flex items-center gap-2">
            <Label htmlFor="campagne-select" className="text-xs whitespace-nowrap">
              Campagne :
            </Label>
            <select
              id="campagne-select"
              className="flex h-10 rounded-md border border-border bg-white px-3 text-sm"
              value={selectedCampagneId}
              onChange={(e) => setSelectedCampagneId(e.target.value)}
            >
              {campagnes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titre} ({c.annee})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {success}
        </p>
      ) : null}

      {!isGlobal ? (
        cotisationsSection
      ) : (
        <Tabs defaultValue="global">
          <TabsList>
            <TabsTrigger value="global">Vue globale</TabsTrigger>
            <TabsTrigger value="formulaire">Formulaire</TabsTrigger>
            <TabsTrigger value="cotisations">Cotisations (Membres & Familles)</TabsTrigger>
            <TabsTrigger value="campagnes">Campagnes</TabsTrigger>
          </TabsList>

          <TabsContent value="global" className="space-y-6 pt-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Objectif global
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xl font-bold text-cma-navy">
                  {formatFCFA(overview?.kpi.objectifGlobal ?? 0)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Total mobilisé (encaissé)
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xl font-bold text-emerald-700">
                  {formatFCFA(overview?.kpi.totalPaye ?? 0)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Taux de réalisation
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xl font-bold text-cma-navy">
                  {overview?.kpi.tauxRealisationPct ?? 0} %
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Contributeurs
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm font-semibold text-cma-navy">
                  {overview?.kpi.nbMembresContributeurs ?? 0} membres ·{" "}
                  {overview?.kpi.nbFamillesContributrices ?? 0} familles
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base text-cma-navy">
                    Progression par famille
                  </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Famille</TableHead>
                        <TableHead>Cotisations</TableHead>
                        <TableHead>Attendu</TableHead>
                        <TableHead>Payé</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(overview?.parFamille ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            Aucune donnée disponible.
                          </TableCell>
                        </TableRow>
                      ) : (
                        (overview?.parFamille ?? []).map((f) => (
                          <TableRow key={f.famille}>
                            <TableCell className="font-medium">{f.famille}</TableCell>
                            <TableCell>{f.nb}</TableCell>
                            <TableCell>{formatFCFA(f.totalAttendu)}</TableCell>
                            <TableCell className="font-semibold text-cma-navy">
                              {formatFCFA(f.totalPaye)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base text-cma-navy">
                    Répartition par communauté / zone
                  </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Zone</TableHead>
                        <TableHead>Cotisations</TableHead>
                        <TableHead>Payé</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(overview?.parZone ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground">
                            Aucune donnée disponible.
                          </TableCell>
                        </TableRow>
                      ) : (
                        (overview?.parZone ?? []).map((z) => (
                          <TableRow key={z.zone}>
                            <TableCell className="font-medium">{z.zone}</TableCell>
                            <TableCell>{z.nb}</TableCell>
                            <TableCell className="font-semibold text-cma-navy">
                              {formatFCFA(z.totalPaye)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="formulaire" className="space-y-6 pt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-cma-navy">
                  Formulaire Espace Moisson
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onCreateParticipant} className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="moisson-nom">Nom</Label>
                    <Input
                      id="moisson-nom"
                      value={partNom}
                      onChange={(e) => setPartNom(e.target.value)}
                      placeholder="Ex. Kouassi"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="moisson-prenom">Prénom</Label>
                    <Input
                      id="moisson-prenom"
                      value={partPrenom}
                      onChange={(e) => setPartPrenom(e.target.value)}
                      placeholder="Ex. Jean"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="moisson-titre">Titre</Label>
                    <Input
                      id="moisson-titre"
                      value={partTitre}
                      onChange={(e) => setPartTitre(e.target.value)}
                      placeholder="Ex. Pasteur, Ancien, Diacre, Invité…"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="moisson-eglise">Église</Label>
                    <Input
                      id="moisson-eglise"
                      value={partEglise}
                      onChange={(e) => setPartEglise(e.target.value)}
                      placeholder="Ex. CMA Grand-Bassam"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Button type="submit">Enregistrer</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base text-cma-navy">
                  Liste des enregistrements ({participants.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nom</TableHead>
                      <TableHead>Prénom</TableHead>
                      <TableHead>Titre</TableHead>
                      <TableHead>Église</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {participants.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          Aucun enregistrement pour le moment.
                        </TableCell>
                      </TableRow>
                    ) : (
                      participants.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.nom}</TableCell>
                          <TableCell>{p.prenom}</TableCell>
                          <TableCell>{p.titre}</TableCell>
                          <TableCell>{p.eglise}</TableCell>
                          <TableCell>{formatDateFR(p.createdAt)}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600"
                              onClick={() => onDeleteParticipant(p.id)}
                            >
                              Supprimer
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cotisations" className="pt-4">
            {cotisationsSection}
          </TabsContent>

          <TabsContent value="campagnes" className="space-y-6 pt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-cma-navy">
                  Nouvelle campagne Moisson
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={onCreateCampagne} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label>Année</Label>
                    <Input
                      type="number"
                      value={campAnnee}
                      onChange={(e) => setCampAnnee(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Titre</Label>
                    <Input
                      value={campTitre}
                      onChange={(e) => setCampTitre(e.target.value)}
                      placeholder="Ex. Grande Moisson 2026"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Thème</Label>
                    <Input
                      value={campTheme}
                      onChange={(e) => setCampTheme(e.target.value)}
                      placeholder="Thème biblique…"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Objectif global (FCFA)</Label>
                    <Input
                      type="number"
                      min="0"
                      value={campObjectif}
                      onChange={(e) => setCampObjectif(e.target.value)}
                      placeholder="Ex. 10000000"
                    />
                  </div>
                  <div className="md:col-span-2 lg:col-span-4">
                    <Button type="submit">Créer la campagne</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base text-cma-navy">Campagnes existantes</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Année</TableHead>
                      <TableHead>Titre</TableHead>
                      <TableHead>Objectif</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campagnes.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          Aucune campagne créée.
                        </TableCell>
                      </TableRow>
                    ) : (
                      campagnes.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>{c.annee}</TableCell>
                          <TableCell className="font-medium">{c.titre}</TableCell>
                          <TableCell>{formatFCFA(c.objectifGlobal)}</TableCell>
                          <TableCell>
                            <Badge variant={c.estActive ? "success" : "outline"}>
                              {c.estActive ? "Active" : "Archivée"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600"
                              onClick={() => onDeleteCampagne(c.id)}
                            >
                              Supprimer
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
