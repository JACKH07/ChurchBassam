import { useEffect, useState } from "react";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/store/auth";

export function PresencesPage() {
  const { user } = useAuth();
  const scopeZone = user?.communauteZone?.trim() ?? "";
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/presences/stats");
      setStats(data);
    })();
  }, []);

  const exportXlsx = async () => {
    const res = await api.get("/presences/export", { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement("a");
    a.href = url;
    a.download = "presences.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-cma-navy">Présences</h2>
          <p className="text-sm text-muted-foreground">
            {scopeZone
              ? `Statistiques et export limités à la communauté « ${scopeZone} ».`
              : "Statistiques et export"}
          </p>
        </div>
        <Button variant="outline" onClick={exportXlsx}>
          Exporter Excel
        </Button>
      </div>
      {stats ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Période courante</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p>Membres actifs : {String(stats.membresActifs)}</p>
            <p>Nombre de cultes : {String(stats.nbCultes)}</p>
            <p>Taux moyen (approx.) : {String(stats.tauxMoyenPct)} %</p>
          </CardContent>
        </Card>
      ) : (
        <p>Chargement…</p>
      )}
    </div>
  );
}
