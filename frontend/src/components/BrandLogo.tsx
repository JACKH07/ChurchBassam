import { cn } from "@/lib/utils";

const CMA_LOGO = "/assets/cma-logo.jpeg?v=3";

/** Bleu officiel du fond logo */
export const CMA_LOGO_BG = "#22427C";

type BrandLogoProps = {
  className?: string;
  imgClassName?: string;
  /** Variante compacte (sidebar / menu mobile) ou large (login). */
  size?: "sm" | "md" | "lg";
  /** Si false, pas de padding interne (zone déjà bleue). */
  padded?: boolean;
};

/** Emblème carré (carte CI + symboles CMA). */
const sizeClass = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-28 w-28 sm:h-32 sm:w-32",
};

const padClass = {
  sm: "p-1.5",
  md: "p-2",
  lg: "p-3",
};

/** Logo CMA — fond toujours bleu (#22427C). */
export function BrandLogo({
  className,
  imgClassName,
  size = "md",
  padded = true,
}: BrandLogoProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-md",
        padded && padClass[size],
        className
      )}
      style={{ backgroundColor: CMA_LOGO_BG }}
    >
      <img
        src={CMA_LOGO}
        alt="Église Protestante Évangélique CMA — Paroisse de Grand Bassam"
        className={cn("object-contain", sizeClass[size], imgClassName)}
      />
    </div>
  );
}
