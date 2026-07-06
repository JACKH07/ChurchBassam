import type { ReactNode } from "react";

const CMA_LOGO = "/assets/cma-logo.png";

type LoginScreenLayoutProps = {
  portalLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function LoginScreenLayout({
  portalLabel,
  children,
  footer,
}: LoginScreenLayoutProps) {
  return (
    <div className="relative flex min-h-screen min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center blur-[2px]"
        style={{ backgroundImage: "url(/assets/login-bg.png)" }}
        aria-hidden
      />
      <div className="absolute inset-0 bg-gradient-to-b from-cma-navy/90 via-cma-teal/75 to-cma-navy/92" aria-hidden />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <img
          src={CMA_LOGO}
          alt="Église Protestante Évangélique CMA — Paroisse de Grand-Bassam"
          className="mb-6 h-auto w-full max-w-[280px] drop-shadow-md sm:max-w-[320px]"
        />

        <p className="mb-1 text-center text-lg font-medium text-white">
          Connectez-vous à votre compte
        </p>
        {portalLabel ? (
          <p className="mb-8 text-center text-sm text-white/75">{portalLabel}</p>
        ) : (
          <div className="mb-8" />
        )}

        <div className="w-full">{children}</div>

        {footer ? (
          <div className="mt-8 w-full text-center text-sm text-white/80">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
