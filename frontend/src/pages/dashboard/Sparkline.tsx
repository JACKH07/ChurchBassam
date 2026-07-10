import { cn } from "@/lib/utils";

type SparklineProps = {
  data: number[];
  stroke?: string;
  className?: string;
  fill?: boolean;
};

/** Mini courbe SVG sans axes (sparkline). */
export function Sparkline({
  data,
  stroke = "#5B4FE9",
  className,
  fill = false,
}: SparklineProps) {
  const values = data.length > 1 ? data : [0, ...(data.length ? data : [1]), 1];
  const w = 120;
  const h = 48;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 8) - 4;
    return `${x},${y}`;
  });
  const line = pts.join(" ");
  const area = `0,${h} ${line} ${w},${h}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-12 w-28 shrink-0 opacity-90", className)}
      aria-hidden
    >
      {fill ? (
        <polygon points={area} fill={stroke} fillOpacity={0.12} />
      ) : null}
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
