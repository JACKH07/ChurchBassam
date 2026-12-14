import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api from "@/api/client";
import { AuthImage } from "@/components/AuthImage";
import { COMMUNAUTES_ZONES } from "@/constants/communautes";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INSCRIPTION_PATH } from "@/lib/appConfig";

export function FideleFormPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const communityZone =
    user?.role === "SECRETAIRE" && user?.communauteZone?.trim()
      ? user.communauteZone.trim()
      : "";
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  /** Édition d’une fiche existante : même personne que l’URL /fideles/:id/edit */
  const isEditMode = Boolean(
    id && /^\d+$/.test(id) && location.pathname.endsWith("/edit")
  );
  const isPublicInscription =
    location.pathname === INSCRIPTION_PATH || location.pathname === "/inscription";
  const initialCategorie = searchParams.get("categorie");
  const departementIdFromUrl = Number(searchParams.get("departementId") || "") || null;
  const departementIdAuto =
    departementIdFromUrl ??
    (user?.role === "RESPONSABLE" ? user.departementsResponsable?.[0]?.id ?? null : null);
  const categorieFromUrl =
    initialCategorie === "ECOLE_DIMANCHE" || initialCategorie === "ADULTE"
      ? initialCategorie
      : null;

  const [categorie, setCategorie] = useState<"ECOLE_DIMANCHE" | "ADULTE">(
    (categorieFromUrl as "ECOLE_DIMANCHE" | "ADULTE" | null) ?? "ADULTE"
  );
  const [nomPrenoms, setNomPrenoms] = useState("");
  const [genre, setGenre] = useState<"M" | "F">("M");
  const [contact, setContact] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [statutFamilialEnfant, setStatutFamilialEnfant] = useState<
    "ORPHELIN" | "A_UN_OU_DEUX_PARENTS"
  >("A_UN_OU_DEUX_PARENTS");
  const [orphelinDetail, setOrphelinDetail] = useState("");
  const [classeEcoleDimanche, setClasseEcoleDimanche] = useState("");
  const [responsableClasse, setResponsableClasse] = useState("");
  const [parentNomTuteur, setParentNomTuteur] = useState("");
  const [parentContact, setParentContact] = useState("");
  const [parentAdresse, setParentAdresse] = useState("");
  const [lieuNaissance, setLieuNaissance] = useState("");
  const [profession, setProfession] = useState("");
  const [statutProfessionnel, setStatutProfessionnel] = useState("");
  const [domaineActivite, setDomaineActivite] = useState("");
  const [statutMatrimonial, setStatutMatrimonial] = useState("");
  const [famille, setFamille] = useState("");
  const [familleNucleaireNom, setFamilleNucleaireNom] = useState("");
  const [estBaptise, setEstBaptise] = useState(false);
  const [anneeBapteme, setAnneeBapteme] = useState("");
  const [activiteReligieuse1, setActiviteReligieuse1] = useState("");
  const [activiteReligieuse2, setActiviteReligieuse2] = useState("");
  const [ancienneCommunaute, setAncienneCommunaute] = useState("");
  const [ancienneteCma, setAncienneteCma] = useState("");
  const [numeroCarte, setNumeroCarte] = useState("");
  const [niveauEtudes, setNiveauEtudes] = useState("");
  const [lieuResidence, setLieuResidence] = useState("");
  const [zone, setZone] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditMode);
  const [fetchError, setFetchError] = useState("");
  const [error, setError] = useState("");
  const [inscriptionSuccess, setInscriptionSuccess] = useState<{
    codeMembre: string;
    nomPrenoms: string;
  } | null>(null);
  /** Étape QR publique : vérifier le nom avant d’ouvrir le formulaire. */
  const [inscriptionStep, setInscriptionStep] = useState<"verify" | "form">(
    () => (searchParams.get("etape") === "form" ? "form" : "verify")
  );
  const [verifyNom, setVerifyNom] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [verifyDone, setVerifyDone] = useState(false);
  const [verifyMatches, setVerifyMatches] = useState<
    Array<{ nomPrenoms: string; codeMembre: string; zone: string | null }>
  >([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [clearPhoto, setClearPhoto] = useState(false);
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

  const formatDateInput = (v?: string | null) => {
    if (!v) return "";
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "";
    const jj = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const aaaa = d.getUTCFullYear();
    return `${jj}/${mm}/${aaaa}`;
  };

  const toApiDate = (v: string): string | null => {
    const raw = v.trim();
    if (!raw) return null;
    const m = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return null;
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    const yyyy = Number(m[3]);
    const date = new Date(Date.UTC(yyyy, mm - 1, dd));
    if (
      date.getUTCFullYear() !== yyyy ||
      date.getUTCMonth() !== mm - 1 ||
      date.getUTCDate() !== dd
    ) {
      return null;
    }
    return `${String(yyyy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(
      2,
      "0"
    )}`;
  };

  useEffect(() => {
    if (!isEditMode && communityZone) {
      setZone(communityZone);
    }
  }, [isEditMode, communityZone]);

  useEffect(() => {
    if (!isEditMode || !id) {
      setInitialLoading(false);
      setFetchError("");
      return;
    }
    let cancelled = false;
    (async () => {
      setInitialLoading(true);
      setFetchError("");
      try {
        const { data } = await api.get(`/fideles/${id}`);
        if (cancelled) return;
        setCategorie((data.categorie ?? "ADULTE") as "ECOLE_DIMANCHE" | "ADULTE");
        setNomPrenoms(data.nomPrenoms);
        setGenre(data.genre);
        setContact(data.contact ?? "");
        setDateNaissance(formatDateInput(data.dateNaissance));
        setStatutFamilialEnfant(
          (data.statutFamilialEnfant ?? "A_UN_OU_DEUX_PARENTS") as
            | "ORPHELIN"
            | "A_UN_OU_DEUX_PARENTS"
        );
        setOrphelinDetail(data.orphelinDetail ?? "");
        setClasseEcoleDimanche(data.classeEcoleDimanche ?? "");
        setResponsableClasse(data.responsableClasse ?? "");
        setParentNomTuteur(data.parentNomTuteur ?? "");
        setParentContact(data.parentContact ?? "");
        setParentAdresse(data.parentAdresse ?? "");
        setLieuNaissance(data.lieuNaissance ?? "");
        setProfession(data.profession ?? "");
        setStatutProfessionnel(data.statutProfessionnel ?? "");
        setDomaineActivite(data.domaineActivite ?? "");
        setStatutMatrimonial(data.statutMatrimonial ?? "");
        setFamille(data.famille ?? "");
        setFamilleNucleaireNom(data.familleNucleaireNom ?? "");
        setEstBaptise(Boolean(data.estBaptise));
        setAnneeBapteme(data.anneeBapteme ? String(data.anneeBapteme) : "");
        setActiviteReligieuse1(data.activiteReligieuse1 ?? "");
        setActiviteReligieuse2(data.activiteReligieuse2 ?? "");
        setAncienneCommunaute(data.ancienneCommunaute ?? "");
        setAncienneteCma(data.ancienneteCma ? String(data.ancienneteCma) : "");
        setNumeroCarte(data.numeroCarte ?? "");
        setNiveauEtudes(data.niveauEtudes ?? "");
        setLieuResidence(data.lieuResidence ?? "");
        setZone(data.zone ?? "");
        setPhotoPreview(data.photoUrl ?? "");
        setClearPhoto(false);
        setPhotoFile(null);
      } catch (err: unknown) {
        if (!cancelled) {
          const ax = err as {
            response?: { status?: number; data?: { message?: string } };
            message?: string;
          };
          const status = ax.response?.status;
          const apiMsg = ax.response?.data?.message;
          const detail =
            status === 403
              ? "Permission refusée pour voir cette fiche."
              : status === 404
                ? "Ce fidèle n’existe pas ou a été supprimé."
                : status === 503
                  ? "Serveur ou base de données indisponible."
                  : apiMsg;
          setFetchError(
            detail
              ? `${detail} Si le problème continue, rechargez la page ou contactez l’administrateur.`
              : "Impossible de charger les informations de cette personne. Vérifiez la connexion ou les droits d’accès."
          );
        }
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isEditMode]);

  useEffect(() => {
    if (!categorieFromUrl || isEditMode) return;
    setCategorie(categorieFromUrl as "ECOLE_DIMANCHE" | "ADULTE");
  }, [categorieFromUrl, isEditMode]);

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const parsedDateNaissance = toApiDate(dateNaissance);
      if (dateNaissance.trim() && !parsedDateNaissance) {
        setError("Date de naissance invalide. Format attendu : JJ/MM/AAAA.");
        return;
      }
      if (
        categorie === "ADULTE" &&
        famille === "Famille nucléaire" &&
        !familleNucleaireNom.trim()
      ) {
        setError("Veuillez renseigner le nom et prénoms pour la famille nucléaire.");
        return;
      }
      if (isEditMode && id) {
        const payload = {
          categorie,
          nomPrenoms,
          genre,
          contact: contact || null,
          dateNaissance: parsedDateNaissance,
          statutFamilialEnfant:
            categorie === "ECOLE_DIMANCHE" ? statutFamilialEnfant : null,
          orphelinDetail:
            categorie === "ECOLE_DIMANCHE" && statutFamilialEnfant === "ORPHELIN"
              ? orphelinDetail || null
              : null,
          classeEcoleDimanche:
            categorie === "ECOLE_DIMANCHE" ? classeEcoleDimanche || null : null,
          responsableClasse:
            categorie === "ECOLE_DIMANCHE" ? responsableClasse || null : null,
          parentNomTuteur:
            categorie === "ECOLE_DIMANCHE" ? parentNomTuteur || null : null,
          parentContact: categorie === "ECOLE_DIMANCHE" ? parentContact || null : null,
          parentAdresse: categorie === "ECOLE_DIMANCHE" ? parentAdresse || null : null,
          lieuNaissance: lieuNaissance || null,
          profession: categorie === "ADULTE" ? profession || null : null,
          statutProfessionnel:
            categorie === "ADULTE" ? statutProfessionnel || null : null,
          domaineActivite: categorie === "ADULTE" ? domaineActivite || null : null,
          statutMatrimonial: categorie === "ADULTE" ? statutMatrimonial || null : null,
          famille: categorie === "ADULTE" ? famille || null : null,
          familleNucleaireNom:
            categorie === "ADULTE" && famille === "Famille nucléaire"
              ? familleNucleaireNom.trim() || null
              : null,
          estBaptise,
          anneeBapteme: anneeBapteme ? Number(anneeBapteme) : null,
          activiteReligieuse1:
            categorie === "ADULTE" ? activiteReligieuse1 || null : null,
          activiteReligieuse2:
            categorie === "ADULTE" ? activiteReligieuse2 || null : null,
          ancienneCommunaute: ancienneCommunaute || null,
          ancienneteCma: ancienneteCma ? Number(ancienneteCma) : null,
          numeroCarte: numeroCarte || null,
          niveauEtudes: niveauEtudes || null,
          lieuResidence: lieuResidence || null,
          zone: zone || null,
          photoUrl: clearPhoto ? null : undefined,
        };
        await api.put(`/fideles/${id}`, {
          ...payload,
        });
        if (photoFile) {
          const fd = new FormData();
          fd.append("photo", photoFile);
          await api.post(`/fideles/${id}/photo`, fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
        navigate(`/fideles/${id}`);
      } else {
        const payload = {
          categorie,
          nomPrenoms,
          genre,
          contact: contact || null,
          dateNaissance: parsedDateNaissance,
          statutFamilialEnfant:
            categorie === "ECOLE_DIMANCHE" ? statutFamilialEnfant : null,
          orphelinDetail:
            categorie === "ECOLE_DIMANCHE" && statutFamilialEnfant === "ORPHELIN"
              ? orphelinDetail || null
              : null,
          classeEcoleDimanche:
            categorie === "ECOLE_DIMANCHE" ? classeEcoleDimanche || null : null,
          responsableClasse:
            categorie === "ECOLE_DIMANCHE" ? responsableClasse || null : null,
          parentNomTuteur:
            categorie === "ECOLE_DIMANCHE" ? parentNomTuteur || null : null,
          parentContact: categorie === "ECOLE_DIMANCHE" ? parentContact || null : null,
          parentAdresse: categorie === "ECOLE_DIMANCHE" ? parentAdresse || null : null,
          lieuNaissance: lieuNaissance || null,
          profession: categorie === "ADULTE" ? profession || null : null,
          statutProfessionnel:
            categorie === "ADULTE" ? statutProfessionnel || null : null,
          domaineActivite: categorie === "ADULTE" ? domaineActivite || null : null,
          statutMatrimonial: categorie === "ADULTE" ? statutMatrimonial || null : null,
          famille: categorie === "ADULTE" ? famille || null : null,
          familleNucleaireNom:
            categorie === "ADULTE" && famille === "Famille nucléaire"
              ? familleNucleaireNom.trim() || null
              : null,
          estBaptise,
          anneeBapteme: anneeBapteme ? Number(anneeBapteme) : null,
          activiteReligieuse1:
            categorie === "ADULTE" ? activiteReligieuse1 || null : null,
          activiteReligieuse2:
            categorie === "ADULTE" ? activiteReligieuse2 || null : null,
          ancienneCommunaute: ancienneCommunaute || null,
          ancienneteCma: ancienneteCma ? Number(ancienneteCma) : null,
          numeroCarte: numeroCarte || null,
          niveauEtudes: niveauEtudes || null,
          lieuResidence: lieuResidence || null,
          zone: zone || null,
          photoUrl: clearPhoto ? null : undefined,
          ...(departementIdAuto && !isPublicInscription
            ? { departementId: departementIdAuto }
            : {}),
        };
        const { data } = isPublicInscription
          ? await api.post<{
              id: number;
              codeMembre: string;
              nomPrenoms: string;
              photoToken?: string;
            }>(
              "/fideles/inscription",
              { ...payload }
            )
          : await api.post("/fideles", { ...payload });
        if (photoFile) {
          const fd = new FormData();
          fd.append("photo", photoFile);
          const photoPath = isPublicInscription
            ? `/fideles/inscription/${data.id}/photo`
            : `/fideles/${data.id}/photo`;
          const photoToken = (data as { photoToken?: string }).photoToken;
          await api.post(photoPath, fd, {
            headers: {
              "Content-Type": "multipart/form-data",
              ...(isPublicInscription && photoToken
                ? { "X-Inscription-Token": photoToken }
                : {}),
            },
          });
        }
        if (isPublicInscription) {
          setInscriptionSuccess({
            codeMembre: data.codeMembre,
            nomPrenoms: data.nomPrenoms,
          });
          return;
        }
        if (departementIdAuto) {
          navigate(`/departements/${departementIdAuto}`);
        } else {
          navigate(`/fideles/${data.id}`);
        }
      }
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Enregistrement impossible. Vérifiez les champs saisis.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (isEditMode && initialLoading) {
    return (
      <Card className="max-w-6xl">
        <CardContent className="py-10">
          <p className="text-center text-muted-foreground">
            Chargement des informations de la personne…
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isEditMode && fetchError) {
    return (
      <Card className="max-w-6xl">
        <CardContent className="space-y-4 py-10">
          <p className="text-center text-red-600" role="alert">
            {fetchError}
          </p>
          <div className="flex justify-center gap-2">
            <Button type="button" variant="outline" onClick={() => navigate("/fideles")}>
              Retour à la liste
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const goToInscriptionForm = (prefillNom?: string) => {
    const nom = (prefillNom ?? verifyNom).trim();
    if (nom) setNomPrenoms(nom);
    setInscriptionStep("form");
  };

  const onVerify = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyError("");
    setVerifyDone(false);
    setVerifyMatches([]);
    const nom = verifyNom.trim().replace(/\s+/g, " ");
    if (nom.length < 2) {
      setVerifyError("Saisissez au moins 2 caractères.");
      return;
    }
    setVerifyLoading(true);
    try {
      const { data } = await api.get<{
        existe: boolean;
        resultats: Array<{
          nomPrenoms: string;
          codeMembre: string;
          zone: string | null;
        }>;
      }>("/fideles/inscription/verifier", { params: { nom } });
      setVerifyMatches(data.resultats ?? []);
      setVerifyDone(true);
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Vérification impossible. Réessayez dans un instant.";
      setVerifyError(message);
    } finally {
      setVerifyLoading(false);
    }
  };

  if (inscriptionSuccess) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="text-cma-navy">Inscription enregistrée</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Merci <strong>{inscriptionSuccess.nomPrenoms}</strong>, votre fiche a bien été
            enregistrée.
          </p>
          <p className="rounded-md border bg-muted/30 p-4 text-center font-mono text-lg font-semibold text-cma-navy">
            {inscriptionSuccess.codeMembre}
          </p>
          <p className="text-sm text-muted-foreground">
            Conservez ce code membre. L’équipe de l’église pourra vous identifier avec.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isPublicInscription && inscriptionStep === "verify") {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="text-cma-navy">Êtes-vous déjà inscrit ?</CardTitle>
          <p className="text-sm text-muted-foreground">
            Saisissez votre nom et prénoms pour vérifier. Si vous n’êtes pas encore
            inscrit, un lien d’inscription s’affichera.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={onVerify} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="verify-nom">Nom et prénoms</Label>
              <Input
                id="verify-nom"
                value={verifyNom}
                onChange={(e) => {
                  setVerifyNom(e.target.value);
                  setVerifyDone(false);
                  setVerifyMatches([]);
                  setVerifyError("");
                }}
                placeholder="Ex. Kouassi Jean"
                autoComplete="name"
                required
              />
            </div>
            {verifyError ? (
              <p className="text-sm text-red-600" role="alert">
                {verifyError}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={verifyLoading}>
              {verifyLoading ? "Vérification…" : "Vérifier"}
            </Button>
          </form>

          {verifyDone && verifyMatches.length > 0 ? (
            <div className="space-y-3 rounded-md border border-cma-navy/20 bg-muted/30 p-4">
              <p className="text-sm font-medium text-cma-navy">
                {verifyMatches.length === 1
                  ? "Une fiche correspond à votre recherche — vous êtes déjà inscrit."
                  : `${verifyMatches.length} fiches correspondent à votre recherche.`}
              </p>
              <ul className="space-y-2">
                {verifyMatches.map((m) => (
                  <li
                    key={m.codeMembre}
                    className="rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <p className="font-medium">{m.nomPrenoms}</p>
                    <p className="font-mono text-cma-navy">{m.codeMembre}</p>
                    {m.zone ? (
                      <p className="text-xs text-muted-foreground">{m.zone}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Conservez votre code membre. Si ce n’est pas vous (homonyme), vous
                pouvez quand même vous inscrire.
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => goToInscriptionForm()}
              >
                Ce n’est pas moi — s’inscrire
              </Button>
            </div>
          ) : null}

          {verifyDone && verifyMatches.length === 0 ? (
            <div className="space-y-3 rounded-md border border-dashed p-4">
              <p className="text-sm text-muted-foreground">
                Aucune inscription trouvée pour « {verifyNom.trim()} ». Vous
                pouvez créer votre fiche.
              </p>
              <Button type="button" className="w-full" onClick={() => goToInscriptionForm()}>
                S’inscrire maintenant
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-6xl">
      <CardHeader>
        <CardTitle>
          {isEditMode
            ? nomPrenoms.trim()
              ? `Modifier : ${nomPrenoms}`
              : "Modifier fidèle"
            : isPublicInscription
              ? "Inscription"
              : departementIdAuto
                ? "Inscrire un membre du département"
                : "Nouveau fidèle"}
        </CardTitle>
        {isPublicInscription ? (
          <button
            type="button"
            className="text-left text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => {
              setInscriptionStep("verify");
              setVerifyDone(false);
              setVerifyMatches([]);
              setVerifyError("");
            }}
          >
            ← Vérifier d’abord si je suis déjà inscrit
          </button>
        ) : null}
        {departementIdAuto && !isPublicInscription && !isEditMode ? (
          <p className="text-sm text-muted-foreground">
            Le nouveau membre sera automatiquement rattaché au département.
          </p>
        ) : null}
        {isEditMode && id ? (
          <p className="text-sm text-muted-foreground">Fiche n° {id} — mettez à jour les champs puis enregistrez.</p>
        ) : null}
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="rounded-md border bg-muted/20 p-4">
            <h3 className="mb-4 text-base font-semibold text-cma-navy">
              Informations personnelles
            </h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-border px-3"
                  value={categorie}
                  onChange={(e) =>
                    setCategorie(e.target.value as "ECOLE_DIMANCHE" | "ADULTE")
                  }
                  disabled={Boolean(categorieFromUrl)}
                >
                  <option value="ECOLE_DIMANCHE">École du Dimanche (enfants)</option>
                  <option value="ADULTE">Adulte (Culte au Temple)</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Nom et prénoms</Label>
                <Input
                  value={nomPrenoms}
                  onChange={(e) => setNomPrenoms(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Genre</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-border px-3"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as "M" | "F")}
                >
                  <option value="M">M</option>
                  <option value="F">F</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Contact</Label>
                <Input value={contact} onChange={(e) => setContact(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Date de naissance</Label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="JJ/MM/AAAA"
                  value={dateNaissance}
                  onChange={(e) => setDateNaissance(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Lieu de naissance</Label>
                <Input
                  value={lieuNaissance}
                  onChange={(e) => setLieuNaissance(e.target.value)}
                />
              </div>
            </div>
          </div>

          {categorie === "ECOLE_DIMANCHE" ? (
            <div className="rounded-md border bg-muted/20 p-4">
              <h3 className="mb-4 text-base font-semibold text-cma-navy">
                École du Dimanche
              </h3>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div className="space-y-2">
                  <Label>Statut familial</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-border px-3"
                    value={statutFamilialEnfant}
                    onChange={(e) =>
                      setStatutFamilialEnfant(
                        e.target.value as "ORPHELIN" | "A_UN_OU_DEUX_PARENTS"
                      )
                    }
                  >
                    <option value="ORPHELIN">Orphelin</option>
                    <option value="A_UN_OU_DEUX_PARENTS">A un ou deux parents</option>
                  </select>
                </div>
                {statutFamilialEnfant === "ORPHELIN" ? (
                  <div className="space-y-2">
                    <Label>Préciser orphelin</Label>
                    <select
                      className="flex h-10 w-full rounded-md border border-border px-3"
                      value={orphelinDetail}
                      onChange={(e) => setOrphelinDetail(e.target.value)}
                    >
                      <option value="">Sélectionner</option>
                      <option value="PERE_DECEDE">Père décédé</option>
                      <option value="MERE_DECEDEE">Mère décédée</option>
                      <option value="LES_DEUX">Les deux</option>
                    </select>
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label>Classe École du Dimanche</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-border px-3"
                    value={classeEcoleDimanche}
                    onChange={(e) => setClasseEcoleDimanche(e.target.value)}
                  >
                    <option value="">Sélectionner une classe</option>
                    <option value="JARDIN_ENFANTS">Jardin d'Enfants</option>
                    <option value="PRIMAIRE">Primaire</option>
                    <option value="INTERMEDIAIRE">Intermédiaire</option>
                    <option value="JUNIOR">Junior</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Nom du parent ou tuteur</Label>
                  <Input
                    value={parentNomTuteur}
                    onChange={(e) => setParentNomTuteur(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Téléphone parent/tuteur</Label>
                  <Input
                    value={parentContact}
                    onChange={(e) => setParentContact(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Adresse parent/tuteur</Label>
                  <Input
                    value={parentAdresse}
                    onChange={(e) => setParentAdresse(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {categorie === "ADULTE" ? (
            <div className="rounded-md border bg-muted/20 p-4">
              <h3 className="mb-4 text-base font-semibold text-cma-navy">
                Informations adultes
              </h3>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div className="space-y-2">
                  <Label>Profession</Label>
                  <Input value={profession} onChange={(e) => setProfession(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Statut</Label>
                  <Input
                    value={statutProfessionnel}
                    onChange={(e) => setStatutProfessionnel(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Domaine activité</Label>
                  <Input
                    value={domaineActivite}
                    onChange={(e) => setDomaineActivite(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Statut matrimonial</Label>
                  <Input
                    value={statutMatrimonial}
                    onChange={(e) => setStatutMatrimonial(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Famille</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-border px-3"
                    value={famille}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFamille(val);
                      if (val !== "Famille nucléaire") {
                        setFamilleNucleaireNom("");
                      }
                    }}
                  >
                    <option value="">Sélectionner une famille</option>
                    {famille && !FAMILLES.includes(famille) ? (
                      <option value={famille}>{famille}</option>
                    ) : null}
                    {FAMILLES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                {famille === "Famille nucléaire" ? (
                  <div className="space-y-2">
                    <Label htmlFor="famille-nucleaire-nom">
                      Nom et prénoms (Famille nucléaire)
                    </Label>
                    <Input
                      id="famille-nucleaire-nom"
                      value={familleNucleaireNom}
                      onChange={(e) => setFamilleNucleaireNom(e.target.value)}
                      placeholder="Ex. Kouassi Jean & Marie"
                      required
                    />
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label>Baptisé</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-border px-3"
                    value={estBaptise ? "oui" : "non"}
                    onChange={(e) => setEstBaptise(e.target.value === "oui")}
                  >
                    <option value="oui">Oui</option>
                    <option value="non">Non</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Année de baptême</Label>
                  <Input
                    type="number"
                    value={anneeBapteme}
                    onChange={(e) => setAnneeBapteme(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Activité 1 religieuse</Label>
                  <Input
                    value={activiteReligieuse1}
                    onChange={(e) => setActiviteReligieuse1(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Activité 2 religieuse</Label>
                  <Input
                    value={activiteReligieuse2}
                    onChange={(e) => setActiviteReligieuse2(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ancienne communauté</Label>
                  <Input
                    value={ancienneCommunaute}
                    onChange={(e) => setAncienneCommunaute(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ancienneté CMA</Label>
                  <Input
                    type="number"
                    value={ancienneteCma}
                    onChange={(e) => setAncienneteCma(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>N° carte CMA</Label>
                  <Input
                    value={numeroCarte}
                    onChange={(e) => setNumeroCarte(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-md border bg-muted/20 p-4">
            <h3 className="mb-4 text-base font-semibold text-cma-navy">
              Compléments
            </h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="space-y-2">
                <Label>Niveau étude</Label>
                <Input value={niveauEtudes} onChange={(e) => setNiveauEtudes(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Lieu de résidence</Label>
                <Input value={lieuResidence} onChange={(e) => setLieuResidence(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Communauté</Label>
                {communityZone ? (
                  <>
                    <Input value={zone} readOnly className="bg-muted" />
                    <p className="text-xs text-muted-foreground">
                      Communauté imposée par votre compte secrétaire ({communityZone}).
                    </p>
                  </>
                ) : (
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  >
                    <option value="">— Choisir —</option>
                    {COMMUNAUTES_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="space-y-2 md:col-span-2 xl:col-span-3">
                <Label>Photo du fidèle</Label>
                <div className="flex flex-wrap items-start gap-4">
                  {photoPreview ? (
                    <AuthImage
                      src={photoPreview}
                      alt="Aperçu fidèle"
                      className="h-24 w-24 rounded-lg object-cover ring-1 ring-border"
                    />
                  ) : (
                    <div className="h-24 w-24 rounded-lg bg-muted" />
                  )}
                  <div className="min-w-[220px] flex-1 space-y-2">
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setPhotoFile(file);
                        if (file) {
                          if (photoPreview.startsWith("blob:")) {
                            URL.revokeObjectURL(photoPreview);
                          }
                          setClearPhoto(false);
                          setPhotoPreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                    {photoPreview ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview("");
                          setClearPhoto(true);
                        }}
                      >
                        Supprimer la photo
                      </Button>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      Formats acceptés : JPG, PNG, WEBP (max 2 Mo).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={loading}>
              Enregistrer
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>
              Annuler
            </Button>
          </div>
          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
