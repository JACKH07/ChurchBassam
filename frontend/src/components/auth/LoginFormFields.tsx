import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type LoginFormFieldsProps = {
  emailId: string;
  passwordId: string;
  email: string;
  password: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  emailPlaceholder?: string;
  submitting?: boolean;
  error?: string | null;
  onSubmit: (e: FormEvent) => void;
  footerLinks?: ReactNode;
};

export function LoginFormFields({
  emailId,
  passwordId,
  email,
  password,
  onEmailChange,
  onPasswordChange,
  emailPlaceholder = "E-mail",
  submitting = false,
  error,
  onSubmit,
  footerLinks,
}: LoginFormFieldsProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="space-y-5">
        <label className="block">
          <span className="sr-only">E-mail</span>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={emailPlaceholder}
            className="login-underline-input"
          />
        </label>

        <label className="relative block">
          <span className="sr-only">Mot de passe</span>
          <input
            id={passwordId}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="Mot de passe"
            className="login-underline-input pr-10"
          />
          <button
            type="button"
            className="absolute bottom-2 right-0 text-white/70 transition hover:text-white"
            onClick={() => setShowPassword((v) => !v)}
            tabIndex={-1}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-white/85">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-white/40 bg-transparent accent-cma-green"
          />
          Rester connecté
        </label>
        <span className="text-white/50 text-xs">Mot de passe oublié ? Contactez la direction.</span>
      </div>

      {error ? (
        <p
          className="rounded-md border border-red-300/40 bg-red-950/40 px-3 py-2 text-sm text-red-100"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className={cn(
          "w-full rounded-full bg-cma-green py-3.5 text-base font-semibold text-white shadow-lg transition",
          "hover:bg-cma-green/90 disabled:cursor-not-allowed disabled:opacity-60"
        )}
      >
        {submitting ? "Connexion…" : "Se connecter"}
      </button>

      {footerLinks ? (
        <div className="login-portal-links border-t border-white/20 pt-6">{footerLinks}</div>
      ) : null}
    </form>
  );
}
