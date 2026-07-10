import { Sparkline } from "@/pages/dashboard/Sparkline";
import { cn } from "@/lib/utils";

export type KpiCardProps = {
  value: string | number;
  label: string;
  spark: number[];
  highlighted?: boolean;
  sparkColor?: string;
};

export function KpiCard({
  value,
  label,
  spark,
  highlighted = false,
  sparkColor,
}: KpiCardProps) {
  const stroke = highlighted ? "#ffffff" : sparkColor ?? "#5B4FE9";

  return (
    <div
      className={cn(
        "relative flex items-center justify-between overflow-hidden rounded-[18px] px-5 py-5 shadow-[0_8px_24px_rgba(26,29,38,0.06)]",
        highlighted
          ? "bg-dash-orange text-white"
          : "bg-white text-dash-ink"
      )}
    >
      <div className="relative z-10 min-w-0">
        <p
          className={cn(
            "text-3xl font-bold tracking-tight sm:text-4xl",
            highlighted ? "text-white" : "text-dash-ink"
          )}
        >
          {value}
        </p>
        <p
          className={cn(
            "mt-1 text-sm",
            highlighted ? "text-white/85" : "text-dash-muted"
          )}
        >
          {label}
        </p>
      </div>
      <Sparkline data={spark} stroke={stroke} fill className="relative z-10" />
    </div>
  );
}
