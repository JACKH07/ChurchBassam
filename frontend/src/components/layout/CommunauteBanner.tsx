import { useAuth } from "@/store/auth";

/** Bandeau pour les comptes limités à une communauté (zone). */
export function CommunauteBanner() {
  const { user } = useAuth();
  const zone = user?.communauteZone?.trim();
  if (!zone) return null;

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-950 sm:px-4 sm:text-sm md:px-8">
      <span className="font-medium">Vue communauté :</span> les listes, statistiques et exports ne
      portent que sur les membres rattachés à la zone{" "}
      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-cma-navy">{zone}</span>
      .
    </div>
  );
}
