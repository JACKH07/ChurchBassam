import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "@/api/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

export function DepartementDetailPage() {
  const { id } = useParams();
  const [membres, setMembres] = useState<
    { fidele: { id: number; codeMembre: string; nomPrenoms: string }; role?: string | null }[]
  >([]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await api.get(`/departements/${id}/membres`);
      setMembres(data);
    })();
  }, [id]);

  return (
    <div className="space-y-4">
      <Button variant="ghost" asChild>
        <Link to="/departements">← Départements</Link>
      </Button>
      <h2 className="text-xl font-bold text-cma-navy">Membres du département</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Nom</TableHead>
            <TableHead>Rôle</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {membres.map((m) => (
            <TableRow key={m.fidele.id}>
              <TableCell>
                <Link className="text-cma-navy underline" to={`/fideles/${m.fidele.id}`}>
                  {m.fidele.codeMembre}
                </Link>
              </TableCell>
              <TableCell>{m.fidele.nomPrenoms}</TableCell>
              <TableCell>{m.role ?? "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
