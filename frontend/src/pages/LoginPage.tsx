import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "@/store/auth";
import { LoginFormFields } from "@/components/auth/LoginFormFields";
import { LoginScreenLayout } from "@/components/auth/LoginScreenLayout";
import { canAccessApp, getPostLoginPath } from "@/lib/authRedirect";

export function LoginPage() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getPostLoginPath(user.role)} replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const u = await login(email.trim().toLowerCase(), password);
      if (!canAccessApp(u.role)) {
        logout();
        setError("Ce compte n’a pas accès à cette application.");
        return;
      }
      navigate(getPostLoginPath(u.role), { replace: true });
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        setError(
          "E-mail ou mot de passe incorrect. Seuls les comptes créés par la direction peuvent se connecter."
        );
        return;
      }
      const msg = isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      setError(
        msg ?? "Connexion impossible. Vérifiez que le serveur backend est démarré."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <LoginScreenLayout>
      <LoginFormFields
        emailId="login-email"
        passwordId="login-password"
        email={email}
        password={password}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        emailPlaceholder="superadmin@churchbassam.com"
        submitting={submitting}
        error={error}
        onSubmit={handleSubmit}
      />
     
    </LoginScreenLayout>
  );
}
