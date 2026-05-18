import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { isPasteurRole } from "@/api/client";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function PasteurLoginPage() {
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
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      if (!isPasteurRole(u.role)) {
        logout();
        setError(
          "Ce portail est réservé au pasteur. Utilisez la connexion super administrateur ou équipe selon votre rôle."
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-slate-900/10 to-muted/40 p-4">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-cma-navy">
          Pasteur — Direction
        </h1>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Vue d’ensemble, fidèles, finances et rapports. Activités en lecture seule, sans
          cultes, annonces ni paramètres système.
        </p>
      </div>
      <Card className="w-full max-w-md border-cma-navy/20 shadow-md">
        <CardHeader>
          <CardTitle>Connexion pasteur</CardTitle>
          <p className="text-sm text-muted-foreground">
            Compte pasteur uniquement — pas le super administrateur technique.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pasteur-email">E-mail</Label>
              <Input
                id="pasteur-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pasteur-password">Mot de passe</Label>
              <PasswordInput
                id="pasteur-password"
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
            <Button
              type="submit"
              className="w-full bg-cma-navy hover:bg-cma-navy/90"
              disabled={submitting}
            >
              {submitting ? "Connexion…" : "Se connecter"}
            </Button>
          </form>
          <p className="login-links">
            <Link
              to="/super-admin/login"
              className="text-cma-navy underline-offset-4 hover:underline"
            >
              Super administrateur
            </Link>
            {" · "}
            <Link to="/staff/login" className="text-cma-navy underline-offset-4 hover:underline">
              Connexion équipe
            </Link>
            {" · "}
            <Link
              to="/secretaire/login"
              className="text-cma-navy underline-offset-4 hover:underline"
            >
              Secrétariat
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
