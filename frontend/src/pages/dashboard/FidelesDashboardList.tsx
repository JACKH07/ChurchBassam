import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark } from "lucide-react";
import api from "@/api/client";
import { AuthImage } from "@/components/AuthImage";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type FideleRow = {
  id: number;
  codeMembre: string;
  nomPrenoms: string;
  genre: string;
  zone?: string | null;
  contact?: string | null;
  categorie?: string;
  estActif: boolean;
  estBaptise: boolean;
  photoUrl?: string | null;
  famille?: string | null;
};

function statutBadge(f: FideleRow) {
  if (!f.estActif) {
    return { label: "Inactif", className: "bg-rose-100 text-rose-700" };
  }
  if (f.estBaptise) {
    return { label: "Baptisé", className: "bg-emerald-100 text-emerald-700" };
  }
  return { label: "Actif", className: "bg-violet-100 text-violet-700" };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function FidelesDashboardList() {
  const [items, setItems] = useState<FideleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<{ data: FideleRow[]; meta: { total: number } }>("/fideles", {
        params: { page: 1, limit: 8, estActif: "true" },
      })
      .then((r) => {
        setItems(r.data.data ?? []);
        setTotal(r.data.meta?.total ?? r.data.data?.length ?? 0);
      })
      .catch(() => {
        setItems([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)] sm:p-6">
      <div className="mb-5">
        <h3 className="text-xl font-bold text-dash-ink">Liste des fidèles</h3>
        <Link
          to="/fideles"
          className="mt-1 inline-block text-sm font-medium text-dash-violet hover:underline"
        >
          {total > 0
            ? `${total} membre${total > 1 ? "s" : ""} au total — voir tout`
            : "Voir tous les fidèles"}
        </Link>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-dash-muted">Chargement…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-dash-muted">Aucun fidèle à afficher.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b border-[#EEF0F5] text-left text-xs uppercase tracking-wide text-dash-muted">
                <th className="pb-3 pr-4 font-medium">Fidèle</th>
                <th className="pb-3 pr-4 font-medium">Code</th>
                <th className="pb-3 pr-4 font-medium">Communauté</th>
                <th className="pb-3 pr-4 font-medium">Contact</th>
                <th className="pb-3 pr-4 font-medium">Statut</th>
                <th className="pb-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((f) => {
                const st = statutBadge(f);
                return (
                  <tr
                    key={f.id}
                    className="border-b border-[#EEF0F5] last:border-0 hover:bg-[#F8F9FC]"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        {f.photoUrl ? (
                          <AuthImage
                            src={f.photoUrl}
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-dash-violet/10 text-xs font-bold text-dash-violet">
                            {initials(f.nomPrenoms)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-dash-ink">
                            {f.nomPrenoms}
                          </p>
                          <p className="truncate text-xs text-dash-muted">
                            {f.genre === "M" ? "Homme" : "Femme"}
                            {f.categorie === "ECOLE_DIMANCHE"
                              ? " · École du dimanche"
                              : " · Adulte"}
                            {f.famille ? ` · ${f.famille}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-dash-ink">{f.codeMembre}</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-dash-ink">{f.zone ?? "—"}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-dash-muted">{f.contact ?? "—"}</td>
                    <td className="py-3.5 pr-4">
                      <Badge
                        className={cn(
                          "rounded-full border-0 px-2.5 py-0.5 font-medium",
                          st.className
                        )}
                      >
                        {st.label}
                      </Badge>
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/fideles/${f.id}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-dash-violet/10 text-dash-violet hover:bg-dash-violet hover:text-white"
                          title="Voir la fiche"
                          aria-label={`Voir ${f.nomPrenoms}`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </Link>
                        <Link
                          to={`/fideles/${f.id}`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-dash-violet text-white hover:bg-dash-violet/90"
                          title="Ouvrir"
                          aria-label={`Ouvrir ${f.nomPrenoms}`}
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Link
          to="/fideles"
          className="text-sm font-medium text-dash-violet hover:underline"
        >
          Voir toute la liste →
        </Link>
      </div>
    </section>
  );
}
