import { useRef, useState, type ReactNode } from "react";
import { Download, FileSpreadsheet, FileText, Upload } from "lucide-react";
import api, {
  canAccessMoisson,
  roleCan,
  ROLES_FINANCES,
  ROLES_PRESENCES,
  type Role,
} from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ROLES_IMPORT_EXPORT_FIDELES: Role[] = ["SUPER_ADMIN", "PASTEUR", "SECRETAIRE"];

type Format = "xlsx" | "pdf";

function messageErreur(e: unknown, defaut: string): string {
  const data = (e as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === "object" && "message" in data) {
    const m = (data as { message: unknown }).message;
    if (m) return String(m);
  }
  return defaut;
}

/** Les erreurs d'un téléchargement (responseType blob) arrivent en Blob : on relit le JSON. */
async function messageErreurBlob(e: unknown, defaut: string): Promise<string> {
  const data = (e as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const j = JSON.parse(await data.text());
      if (j?.message) return String(j.message);
    } catch {
      /* ignore */
    }
  }
  return messageErreur(e, defaut);
}

async function telecharger(url: string, params: Record<string, string | number>, nomFichier: string) {
  const { data } = await api.get<Blob>(url, { params, responseType: "blob" });
  const lien = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = lien;
  a.download = nomFichier;
  a.click();
  URL.revokeObjectURL(lien);
}

const MOIS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString("fr-FR", { month: "long" })
);

function SelecteurMois({
  mois,
  annee,
  onChange,
}: {
  mois: number;
  annee: number;
  onChange: (mois: number, annee: number) => void;
}) {
  const anneeCourante = new Date().getFullYear();
  const annees = [anneeCourante - 2, anneeCourante - 1, anneeCourante, anneeCourante + 1];
  const cls = "h-9 rounded-md border border-input bg-background px-2 text-sm capitalize";
  return (
    <div className="flex gap-2">
      <select className={cls} value={mois} onChange={(e) => onChange(Number(e.target.value), annee)} aria-label="Mois">
        {MOIS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select className={cls} value={annee} onChange={(e) => onChange(mois, Number(e.target.value))} aria-label="Année">
        {annees.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
    </div>
  );
}

function BoutonsExport({ onExport, occupe }: { onExport: (f: Format) => void; occupe: string | null }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={!!occupe} onClick={() => onExport("xlsx")}>
        <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-600" />
        {occupe === "xlsx" ? "Génération…" : "Excel"}
      </Button>
      <Button type="button" variant="outline" disabled={!!occupe} onClick={() => onExport("pdf")}>
        <FileText className="mr-2 h-4 w-4 text-red-600" />
        {occupe === "pdf" ? "Génération…" : "PDF"}
      </Button>
    </div>
  );
}

function Bloc({ titre, description, children }: { titre: string; description: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg text-cma-navy">{titre}</CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

export function ImportExportPanel() {
  const { user } = useAuth();
  const role = user?.role as Role | undefined;
  const now = new Date();
  const [periode, setPeriode] = useState({ mois: now.getMonth() + 1, annee: now.getFullYear() });
  const [occupe, setOccupe] = useState<Record<string, string | null>>({});
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const fichierRef = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [importEnCours, setImportEnCours] = useState(false);

  const peutFideles = roleCan(role, ROLES_IMPORT_EXPORT_FIDELES);
  const peutPresences = roleCan(role, ROLES_PRESENCES);
  const peutFinances = roleCan(role, ROLES_FINANCES);
  const peutMoisson = canAccessMoisson(user);
  const date = now.toISOString().slice(0, 10);
  const suffixeMois = `${periode.annee}-${String(periode.mois).padStart(2, "0")}`;

  const exporter = async (
    cle: string,
    format: Format,
    url: string,
    params: Record<string, string | number>,
    nom: string
  ) => {
    setMessage(null);
    setOccupe((o) => ({ ...o, [cle]: format }));
    try {
      await telecharger(url, { ...params, format }, `${nom}.${format}`);
    } catch (e) {
      setMessage({ type: "erreur", texte: await messageErreurBlob(e, "Le fichier n’a pas pu être généré.") });
    } finally {
      setOccupe((o) => ({ ...o, [cle]: null }));
    }
  };

  const importer = async () => {
    if (!fichier) return;
    setMessage(null);
    setImportEnCours(true);
    try {
      const fd = new FormData();
      fd.append("file", fichier);
      const { data } = await api.post<{ lignes: number; created?: number; updated?: number }>(
        "/fideles/import",
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      const details = [
        data.created !== undefined ? `${data.created} ajouté(s)` : null,
        data.updated !== undefined ? `${data.updated} mis à jour` : null,
      ]
        .filter(Boolean)
        .join(", ");
      setMessage({
        type: "ok",
        texte: `Import terminé : ${data.lignes} ligne(s) lue(s)${details ? ` — ${details}` : ""}.`,
      });
      setFichier(null);
      if (fichierRef.current) fichierRef.current.value = "";
    } catch (e) {
      setMessage({ type: "erreur", texte: messageErreur(e, "L’import a échoué. Vérifiez le fichier.") });
    } finally {
      setImportEnCours(false);
    }
  };

  const aucunAcces = !peutFideles && !peutPresences && !peutFinances && !peutMoisson;

  return (
    <div className="space-y-6">
      {message ? (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {message.texte}
        </div>
      ) : null}

      {aucunAcces ? (
        <p className="text-muted-foreground">Votre rôle ne donne accès à aucun export.</p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {peutFideles ? (
          <Bloc
            titre="Fidèles — exporter"
            description="Liste complète des fidèles. Le fichier Excel peut être modifié puis réimporté."
          >
            <BoutonsExport
              occupe={occupe.fideles ?? null}
              onExport={(f) => exporter("fideles", f, "/fideles/export", {}, `fideles-${date}`)}
            />
          </Bloc>
        ) : null}

        {peutFideles ? (
          <Bloc
            titre="Fidèles — importer (Excel)"
            description="Ajoute les nouveaux fidèles et met à jour ceux qui existent déjà (même nom ou même n° de carte)."
          >
            <Button
              type="button"
              variant="ghost"
              className="h-auto px-0 text-cma-navy underline-offset-2 hover:bg-transparent hover:underline"
              onClick={() =>
                exporter("modele", "xlsx", "/fideles/import/modele", {}, "modele-import-fideles").catch(() => undefined)
              }
            >
              <Download className="mr-1 h-4 w-4" /> Télécharger le modèle Excel à remplir
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fichierRef}
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="max-w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
                onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
              />
              <Button type="button" disabled={!fichier || importEnCours} onClick={importer}>
                <Upload className="mr-2 h-4 w-4" />
                {importEnCours ? "Import en cours…" : "Importer"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Seuls les fichiers Excel (.xlsx) peuvent être importés : un PDF ne contient pas de données exploitables.
            </p>
          </Bloc>
        ) : null}

        {peutPresences || peutFinances ? (
          <Bloc titre="Période des exports mensuels" description="Utilisée pour les présences et les finances.">
            <SelecteurMois
              mois={periode.mois}
              annee={periode.annee}
              onChange={(mois, annee) => setPeriode({ mois, annee })}
            />
          </Bloc>
        ) : null}

        {peutPresences ? (
          <Bloc titre="Présences aux cultes" description="Pointages de tous les cultes du mois choisi.">
            <BoutonsExport
              occupe={occupe.presences ?? null}
              onExport={(f) =>
                exporter("presences", f, "/presences/export", periode, `presences-${suffixeMois}`)
              }
            />
          </Bloc>
        ) : null}

        {peutFinances ? (
          <Bloc
            titre="Finances"
            description="Offrandes, dons, cotisations et dépenses du mois choisi, avec le bilan."
          >
            <BoutonsExport
              occupe={occupe.finances ?? null}
              onExport={(f) => exporter("finances", f, "/finances/export", periode, `finances-${suffixeMois}`)}
            />
          </Bloc>
        ) : null}

        {peutMoisson ? (
          <Bloc titre="Espace Moisson" description="Cotisations de la campagne Moisson en cours, avec les totaux.">
            <BoutonsExport
              occupe={occupe.moisson ?? null}
              onExport={(f) =>
                exporter("moisson", f, "/moisson/rapport", {}, `rapport-cotisations-moisson-${date}`)
              }
            />
          </Bloc>
        ) : null}
      </div>
    </div>
  );
}
