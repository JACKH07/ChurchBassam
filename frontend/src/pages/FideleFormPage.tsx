import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function FideleFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const initialCategorie = searchParams.get("categorie");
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
  const [error, setError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [clearPhoto, setClearPhoto] = useState(false);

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
    if (!isEdit || !id) return;
    (async () => {
      const { data } = await api.get(`/fideles/${id}`);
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
    })();
  }, [id, isEdit]);

  useEffect(() => {
    if (!categorieFromUrl || isEdit) return;
    setCategorie(categorieFromUrl as "ECOLE_DIMANCHE" | "ADULTE");
  }, [categorieFromUrl, isEdit]);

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
      if (isEdit && id) {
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
        const { data } = await api.post("/fideles", {
          ...payload,
        });
        if (photoFile) {
          const fd = new FormData();
          fd.append("photo", photoFile);
          await api.post(`/fideles/${data.id}/photo`, fd, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
        navigate(`/fideles/${data.id}`);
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

  return (
    <Card className="max-w-4xl">
      <CardHeader>
        <CardTitle>{isEdit ? "Modifier fidèle" : "Nouveau fidèle"}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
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
          {categorie === "ECOLE_DIMANCHE" ? (
            <>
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
            </>
          ) : null}
          <div className="space-y-2">
            <Label>Lieu de naissance</Label>
            <Input value={lieuNaissance} onChange={(e) => setLieuNaissance(e.target.value)} />
          </div>
          {categorie === "ADULTE" ? (
            <>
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
                <Input value={domaineActivite} onChange={(e) => setDomaineActivite(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Statut matrimonial</Label>
                <Input
                  value={statutMatrimonial}
                  onChange={(e) => setStatutMatrimonial(e.target.value)}
                />
              </div>
            </>
          ) : null}
          {categorie === "ADULTE" ? (
            <>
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
            </>
          ) : null}
          {categorie === "ADULTE" ? (
            <>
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
            </>
          ) : null}
          {categorie === "ADULTE" ? (
            <>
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
                <Input value={numeroCarte} onChange={(e) => setNumeroCarte(e.target.value)} />
              </div>
            </>
          ) : null}
          <div className="space-y-2">
            <Label>Niveau étude</Label>
            <Input value={niveauEtudes} onChange={(e) => setNiveauEtudes(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Lieu de résidence</Label>
            <Input value={lieuResidence} onChange={(e) => setLieuResidence(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Zone</Label>
            <Input value={zone} onChange={(e) => setZone(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Photo du fidèle</Label>
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Aperçu fidèle"
                className="h-24 w-24 rounded-lg object-cover ring-1 ring-border"
              />
            ) : (
              <div className="h-24 w-24 rounded-lg bg-muted" />
            )}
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
