import { useEffect, useState, type FormEvent } from "react";
import api, { roleCan, ROLES_ACTIVITES_GESTION } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateFR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type Act = {
  id: number;
  titre: string;
  type: string;
  dateDebut: string;
  lieu?: string | null;
  statut: string;
};

export function ActivitesPage() {
  const { user } = useAuth();
  const canManage = roleCan(user?.role, ROLES_ACTIVITES_GESTION);
  const [items, setItems] = useState<Act[]>([]);
  const [titre, setTitre] = useState("");
  const [type, setType] = useState("Réunion");
  const [dateDebut, setDateDebut] = useState(new Date().toISOString().slice(0, 10));

  const load = async () => {
    const { data } = await api.get("/activites");
    setItems(data);
  };

  useEffect(() => {
    load();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/activites", {
      titre,
      type,
      dateDebut: new Date(dateDebut).toISOString(),
    });
    setTitre("");
    load();
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold text-cma-navy">Activités</h2>
      {canManage ? (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nouvelle activité</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label>Titre</Label>
              <Input value={titre} onChange={(e) => setTitre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Input value={type} onChange={(e) => setType(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Date début</Label>
              <Input
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
              />
            </div>
            <Button type="submit">Créer</Button>
          </form>
        </CardContent>
      </Card>
      ) : (
        <p className="text-sm text-muted-foreground">
          Consultation seule — la création d’activités est réservée au super administrateur et aux secrétaires.
        </p>
      )}
      <ul className="space-y-3">
        {items.map((a) => (
          <li
            key={a.id}
            className="flex flex-wrap items-center justify-between rounded-lg border border-border bg-white p-4"
          >
            <div>
              <p className="font-medium text-cma-navy">{a.titre}</p>
              <p className="text-sm text-muted-foreground">
                {formatDateFR(a.dateDebut)}
                {a.lieu ? ` · ${a.lieu}` : ""}
              </p>
            </div>
            <Badge variant="outline">{a.statut}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
