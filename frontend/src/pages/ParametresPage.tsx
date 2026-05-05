import { useEffect, useState, type FormEvent } from "react";
import api from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export function ParametresPage() {
  const [eglise, setEglise] = useState({
    nom: "",
    adresse: "",
    contact: "",
    email: "",
  });
  const [zones, setZones] = useState<{ id: number; nom: string }[]>([]);
  const [zoneNom, setZoneNom] = useState("");
  const [users, setUsers] = useState<
    { id: number; email: string; role: string; isActive: boolean }[]
  >([]);

  const load = async () => {
    const [e, z, u] = await Promise.all([
      api.get("/parametres/eglise"),
      api.get("/parametres/zones"),
      api.get("/parametres/utilisateurs"),
    ]);
    setEglise({
      nom: e.data.nom ?? "",
      adresse: e.data.adresse ?? "",
      contact: e.data.contact ?? "",
      email: e.data.email ?? "",
    });
    setZones(z.data);
    setUsers(u.data);
  };

  useEffect(() => {
    load();
  }, []);

  const saveEglise = async (e: FormEvent) => {
    e.preventDefault();
    await api.put("/parametres/eglise", eglise);
    load();
  };

  const addZone = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/parametres/zones", { nom: zoneNom });
    setZoneNom("");
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-cma-navy">Paramètres</h2>
      <Tabs defaultValue="eglise">
        <TabsList>
          <TabsTrigger value="eglise">Église</TabsTrigger>
          <TabsTrigger value="zones">Zones</TabsTrigger>
          <TabsTrigger value="users">Utilisateurs</TabsTrigger>
          <TabsTrigger value="backup">Sauvegarde</TabsTrigger>
        </TabsList>
        <TabsContent value="eglise">
          <form onSubmit={saveEglise} className="max-w-md space-y-4 rounded-lg border bg-white p-6">
            <div className="space-y-2">
              <Label>Nom</Label>
              <Input
                value={eglise.nom}
                onChange={(ev) => setEglise({ ...eglise, nom: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Adresse</Label>
              <Input
                value={eglise.adresse}
                onChange={(ev) => setEglise({ ...eglise, adresse: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Contact</Label>
              <Input
                value={eglise.contact}
                onChange={(ev) => setEglise({ ...eglise, contact: ev.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={eglise.email}
                onChange={(ev) => setEglise({ ...eglise, email: ev.target.value })}
              />
            </div>
            <Button type="submit">Enregistrer</Button>
          </form>
        </TabsContent>
        <TabsContent value="zones" className="space-y-4">
          <form onSubmit={addZone} className="flex gap-2 max-w-md">
            <Input
              placeholder="Nouvelle zone"
              value={zoneNom}
              onChange={(e) => setZoneNom(e.target.value)}
            />
            <Button type="submit">Ajouter</Button>
          </form>
          <ul className="space-y-2">
            {zones.map((z) => (
              <li key={z.id} className="rounded border bg-white px-4 py-2">
                {z.nom}
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="users">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>{u.role}</TableCell>
                  <TableCell>
                    <Badge variant={u.isActive ? "success" : "danger"}>
                      {u.isActive ? "Actif" : "Inactif"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={async () => {
                        await api.put(`/parametres/utilisateurs/${u.id}`, {
                          isActive: !u.isActive,
                        });
                        load();
                      }}
                    >
                      Basculer
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="backup">
          <p className="text-sm text-muted-foreground max-w-xl">
            Pour une sauvegarde MariaDB/MySQL, utilisez par exemple{" "}
            <code className="rounded bg-muted px-1">mysqldump</code> ou l’export depuis phpMyAdmin.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
