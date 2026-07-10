import { useState, type FormEvent } from "react";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const TYPES = ["MEMBRES", "PRESENCES", "FINANCES", "MENSUEL", "TRIMESTRIEL", "ANNUEL"];

export function RapportsPage() {
  const [type, setType] = useState("MEMBRES");
  const [periode, setPeriode] = useState("2026-Q1");
  const [lastId, setLastId] = useState<number | null>(null);
  const [contenu, setContenu] = useState<string>("");

  const onGenerer = async (e: FormEvent) => {
    e.preventDefault();
    const { data } = await api.post("/rapports/generer", { type, periode });
    setLastId(data.id);
    setContenu(JSON.stringify(data.contenu, null, 2));
  };

  const downloadPdf = async () => {
    if (!lastId) return;
    const res = await api.get(`/rapports/${lastId}/pdf`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-${lastId}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const voirPdf = async () => {
    if (!lastId) return;
    const res = await api.get(`/rapports/${lastId}/pdf`, { responseType: "blob" });
    const url = window.URL.createObjectURL(
      new Blob([res.data], { type: "application/pdf" })
    );
    window.open(url, "_blank");
  };

  const downloadPptx = async () => {
    if (!lastId) return;
    const res = await api.get(`/rapports/${lastId}/pptx`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-${lastId}.pptx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold text-cma-navy">Rapports</h2>
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base">Générer un rapport</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onGenerer} className="space-y-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <select
                className="h-10 w-full rounded-md border px-3"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Période (ex. 2026-Q1, 2026-01)</Label>
              <Input value={periode} onChange={(e) => setPeriode(e.target.value)} />
            </div>
            <Button type="submit">Générer</Button>
          </form>
        </CardContent>
      </Card>
      {contenu ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Aperçu (JSON)</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" type="button" onClick={voirPdf} disabled={!lastId}>
                Voir le PDF
              </Button>
              <Button variant="gold" type="button" onClick={downloadPdf} disabled={!lastId}>
                Télécharger PDF
              </Button>
              <Button variant="gold" type="button" onClick={downloadPptx} disabled={!lastId}>
                Télécharger PowerPoint
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="max-h-96 overflow-auto rounded bg-muted p-4 text-xs">{contenu}</pre>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
