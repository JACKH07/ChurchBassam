import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Dept = {
  id: number;
  nom: string;
  type: string;
  responsable: { nomPrenoms: string } | null;
  _count: { membres: number };
};

export function DepartementsPage() {
  const [items, setItems] = useState<Dept[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/departements");
      setItems(data);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-cma-navy">Départements</h2>
        <p className="text-sm text-muted-foreground">Structures et services</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((d) => (
          <Link key={d.id} to={`/departements/${d.id}`}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader className="pb-2">
                <Badge variant="outline" className="w-fit text-xs">
                  {d.type.replace(/_/g, " ")}
                </Badge>
                <CardTitle className="text-lg">{d.nom}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <p>
                  Responsable : {d.responsable?.nomPrenoms ?? "—"}
                </p>
                <p className="mt-1 font-medium text-cma-navy">
                  {d._count.membres} membre(s)
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
