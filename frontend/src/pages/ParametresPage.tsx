import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import api, { type Role } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { COMMUNAUTES_ZONES } from "@/constants/communautes";

const ROLES_CREATABLE: { value: Role; label: string }[] = [
  { value: "SECRETAIRE", label: "Secrétaire (communauté)" },
  { value: "TRESORIER", label: "Trésorier" },
  { value: "ANCIEN", label: "Ancien" },
  { value: "RESPONSABLE", label: "Responsable de département" },
  { value: "MEMBRE", label: "Membre (espace fidèle)" },
];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super administrateur",
  PASTEUR: "Pasteur",
  ANCIEN: "Ancien",
  SECRETAIRE: "Secrétaire",
  TRESORIER: "Trésorier",
  RESPONSABLE: "Responsable",
  MEMBRE: "Membre",
};

type AppUser = {
  id: number;
  email: string;
  role: string;
  isActive: boolean;
  communauteZone?: string | null;
};

export function ParametresPage() {
  const [eglise, setEglise] = useState({
    nom: "",
    adresse: "",
    contact: "",
    email: "",
  });
  const [zones, setZones] = useState<{ id: number; nom: string }[]>([]);
  const [zoneNom, setZoneNom] = useState("");
  const [users, setUsers] = useState<AppUser[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("SECRETAIRE");
  const [newZone, setNewZone] = useState("");
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [userFormSuccess, setUserFormSuccess] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);
  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState("");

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

  const createUser = async (e: FormEvent) => {
    e.preventDefault();
    setUserFormError(null);
    setUserFormSuccess(null);
    setCreatingUser(true);
    try {
      const payload: {
        email: string;
        password: string;
        role: Role;
        communauteZone?: string;
      } = {
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      };
      if (newRole === "SECRETAIRE") {
        payload.communauteZone = newZone.trim();
      }
      await api.post("/auth/register", payload);
      setNewEmail("");
      setNewPassword("");
      setNewRole("SECRETAIRE");
      setNewZone("");
      setUserFormSuccess("Compte créé. L’utilisateur peut se connecter avec l’e-mail et le mot de passe définis.");
      await load();
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setUserFormError(msg ?? "Impossible de créer le compte.");
    } finally {
      setCreatingUser(false);
    }
  };

  const submitPasswordReset = async (userId: number) => {
    if (resetPassword.length < 8) {
      setUserFormError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setUserFormError(null);
    try {
      await api.put(`/parametres/utilisateurs/${userId}`, { password: resetPassword });
      setResetPasswordId(null);
      setResetPassword("");
      setUserFormSuccess("Mot de passe mis à jour.");
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setUserFormError(msg ?? "Échec de la mise à jour du mot de passe.");
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-cma-navy">Paramètres</h2>
      <Tabs defaultValue="eglise">
        <TabsList>
          <TabsTrigger value="eglise">Église</TabsTrigger>
          <TabsTrigger value="zones">Communautés</TabsTrigger>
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
          <p className="text-sm text-muted-foreground max-w-xl">
            Communautés officielles :{" "}
            <strong>{COMMUNAUTES_ZONES.join(" · ")}</strong>. Elles sont créées
            automatiquement au démarrage ; vous pouvez en ajouter d’autres si besoin.
          </p>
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
        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Créer un compte d’accès</CardTitle>
              <p className="text-sm text-muted-foreground">
                Définissez l’e-mail et le mot de passe pour les personnes qui utilisent l’application
                (secrétariat, trésorerie, anciens, responsables, etc.).
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={createUser} className="grid gap-4 max-w-xl">
                <div className="space-y-2">
                  <Label htmlFor="new-user-email">E-mail de connexion</Label>
                  <Input
                    id="new-user-email"
                    type="email"
                    autoComplete="off"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-user-password">Mot de passe (8 caractères min.)</Label>
                  <PasswordInput
                    id="new-user-password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-user-role">Rôle</Label>
                  <select
                    id="new-user-role"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                  >
                    {ROLES_CREATABLE.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                {newRole === "SECRETAIRE" ? (
                  <div className="space-y-2">
                    <Label htmlFor="new-user-zone">Communauté</Label>
                    <select
                      id="new-user-zone"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={newZone}
                      onChange={(e) => setNewZone(e.target.value)}
                      required
                    >
                      <option value="">— Choisir —</option>
                      {COMMUNAUTES_ZONES.map((nom) => (
                        <option key={nom} value={nom}>
                          {nom}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      Le secrétaire ne verra que les fidèles de cette zone. Créez la zone dans l’onglet
                      « Zones » si besoin.
                    </p>
                  </div>
                ) : null}
                {userFormError ? (
                  <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {userFormError}
                  </p>
                ) : null}
                {userFormSuccess ? (
                  <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                    {userFormSuccess}
                  </p>
                ) : null}
                <Button type="submit" disabled={creatingUser}>
                  {creatingUser ? "Création…" : "Créer le compte"}
                </Button>
              </form>
            </CardContent>
          </Card>
          <div className="rounded-lg border bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Communauté</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.email}</TableCell>
                    <TableCell>{ROLE_LABELS[u.role] ?? u.role}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.communauteZone ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? "success" : "danger"}>
                        {u.isActive ? "Actif" : "Inactif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        onClick={() => {
                          setUserFormSuccess(null);
                          setResetPasswordId(resetPasswordId === u.id ? null : u.id);
                          setResetPassword("");
                        }}
                      >
                        Mot de passe
                      </Button>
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
                        {u.isActive ? "Désactiver" : "Activer"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {resetPasswordId != null ? (
            <Card>
              <CardContent className="flex flex-wrap items-end gap-3 pt-6">
                <div className="space-y-2 flex-1 min-w-[200px]">
                  <Label htmlFor="reset-password">
                    Nouveau mot de passe pour{" "}
                    {users.find((x) => x.id === resetPasswordId)?.email}
                  </Label>
                  <PasswordInput
                    id="reset-password"
                    minLength={8}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                  />
                </div>
                <Button type="button" onClick={() => submitPasswordReset(resetPasswordId)}>
                  Enregistrer
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setResetPasswordId(null);
                    setResetPassword("");
                  }}
                >
                  Annuler
                </Button>
              </CardContent>
            </Card>
          ) : null}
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
