import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function SecretaireLoginPage() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    if (user.role === "MEMBRE") {
      return <Navigate to="/membre" replace />;
    }
    if (user.role === "SECRETAIRE") {
      return <Navigate to="/dashboard" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      if (u.role !== "SECRETAIRE") {
        logout();
        setError(
          "Ce portail est réservé aux comptes secrétaire de communauté. Utilisez la connexion équipe ou super administrateur selon votre rôle."
        );
        return;
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(msg ?? "Connexion impossible. Vérifiez vos identifiants et que le serveur est démarré.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-cma-navy/5 to-muted/40 p-4">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-cma-navy">
          Secrétariat — communautés
        </h1>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Connexion réservée aux secrétaires de communauté. Après connexion, vous accédez à la même
          application avec un périmètre limité à votre zone.
        </p>
      </div>
      <Card className="w-full max-w-md shadow-md">
        <CardHeader>
          <CardTitle>Connexion</CardTitle>
          <p className="text-sm text-muted-foreground">
            Saisissez l’e-mail et le mot de passe fournis par la direction.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="secretaire-email">E-mail</Label>
              <Input
                id="secretaire-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                required
                placeholder="nom@exemple.cma"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="secretaire-password">Mot de passe</Label>
              <PasswordInput
                id="secretaire-password"
                autoComplete="current-password"
                value={password}
                onChange={(ev) => setPassword(ev.target.value)}
                required
              />
            </div>
            {error ? (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Connexion…" : "Se connecter"}
            </Button>
          </form>
          <p className="login-links">
            <Link to="/inscription" className="text-cma-navy underline-offset-4 hover:underline">
              Inscription fidèle (formulaire)
            </Link>
            {" · "}
            <Link to="/tresorier/login" className="text-cma-navy underline-offset-4 hover:underline">
              Trésorerie
            </Link>
            {" · "}
            <Link to="/staff/login" className="text-cma-navy underline-offset-4 hover:underline">
              Connexion équipe
            </Link>
            {" · "}
            <Link to="/super-admin/login" className="text-cma-navy underline-offset-4 hover:underline">
              Direction — Pasteur
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
