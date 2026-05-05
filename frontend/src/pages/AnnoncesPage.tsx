import { useEffect, useState, type FormEvent } from "react";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateFR } from "@/lib/utils";

export function AnnoncesPage() {
  const [items, setItems] = useState<{ id: number; titre: string; contenu: string; createdAt: string }[]>(
    []
  );
  const [titre, setTitre] = useState("");
  const [contenu, setContenu] = useState("");
  const [cible, setCible] = useState("TOUS");

  const load = async () => {
    const { data } = await api.get("/annonces");
    setItems(data);
  };

  useEffect(() => {
    load();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/annonces", { titre, contenu, cible });
    setTitre("");
    setContenu("");
    load();
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold text-cma-navy">Annonces</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publier une annonce</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label>Titre</Label>
              <Input value={titre} onChange={(e) => setTitre(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Contenu</Label>
              <textarea
                className="flex min-h-[100px] w-full rounded-md border border-border px-3 py-2 text-sm"
                value={contenu}
                onChange={(e) => setContenu(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Cible</Label>
              <Input value={cible} onChange={(e) => setCible(e.target.value)} />
            </div>
            <Button type="submit">Publier</Button>
          </form>
        </CardContent>
      </Card>
      <ul className="space-y-4">
        {items.map((a) => (
          <li key={a.id} className="rounded-lg border border-border bg-white p-4">
            <p className="font-semibold text-cma-navy">{a.titre}</p>
            <p className="text-xs text-muted-foreground">{formatDateFR(a.createdAt)}</p>
            <p className="mt-2 text-sm">{a.contenu}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
