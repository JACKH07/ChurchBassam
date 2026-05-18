import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

export type FamilleStatRow = {
  famille: string;
  total: number;
  actifs: number;
  inactifs: number;
};

type Props = {
  familles: FamilleStatRow[];
  titre?: string;
  description?: string;
};

function shortFamille(name: string, max = 22) {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export function FamillesDashboardSection({
  familles,
  titre = "Statistiques par famille (adultes)",
  description = "Répartition des adultes du Temple par famille — actifs et inactifs.",
}: Props) {
  const totalAdultes = familles.reduce((s, f) => s + f.total, 0);
  const totalActifs = familles.reduce((s, f) => s + f.actifs, 0);
  const totalInactifs = familles.reduce((s, f) => s + f.inactifs, 0);

  const chartData = familles.map((f) => ({
    ...f,
    shortName: shortFamille(f.famille),
  }));

  const chartHeight = Math.min(560, Math.max(240, familles.length * 36));

  if (familles.length === 0) {
    return (
      <section className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-cma-navy">{titre}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Aucune famille renseignée pour les adultes. Complétez le champ « famille » sur les
            fiches fidèles ou réimportez le fichier Excel avec la colonne famille.
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-cma-navy">{titre}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Familles</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{familles.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Adultes (familles)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-cma-navy">{totalAdultes}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Actifs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-emerald-700">{totalActifs}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Inactifs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-red-700">{totalInactifs}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Effectifs par famille</CardTitle>
        </CardHeader>
        <CardContent style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis dataKey="shortName" type="category" width={140} />
              <Tooltip
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.famille ?? ""
                }
              />
              <Legend />
              <Bar dataKey="actifs" stackId="a" fill="#2E7D32" name="Actifs" />
              <Bar dataKey="inactifs" stackId="a" fill="#C62828" name="Inactifs" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Détail — {familles.length} famille{familles.length > 1 ? "s" : ""}
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 pr-4 font-medium">Famille</th>
                <th className="pb-2 pr-4 text-right font-medium">Total</th>
                <th className="pb-2 pr-4 text-right font-medium text-emerald-700">Actifs</th>
                <th className="pb-2 text-right font-medium text-red-700">Inactifs</th>
              </tr>
            </thead>
            <tbody>
              {familles.map((f) => (
                <tr key={f.famille} className="border-b border-border/60 last:border-0">
                  <td className="py-2 pr-4 font-medium text-cma-navy">{f.famille}</td>
                  <td className="py-2 pr-4 text-right">{f.total}</td>
                  <td className="py-2 pr-4 text-right text-emerald-700">{f.actifs}</td>
                  <td className="py-2 text-right text-red-700">{f.inactifs}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t font-semibold text-cma-navy">
                <td className="pt-3 pr-4">Total</td>
                <td className="pt-3 pr-4 text-right">{totalAdultes}</td>
                <td className="pt-3 pr-4 text-right text-emerald-700">{totalActifs}</td>
                <td className="pt-3 text-right text-red-700">{totalInactifs}</td>
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>
    </section>
  );
}
