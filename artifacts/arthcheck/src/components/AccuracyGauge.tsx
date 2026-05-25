import { cn } from "@/lib/utils";

interface AccuracyGaugeProps {
  score: number | null | undefined;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function AccuracyGauge({ score, size = 'md', className }: AccuracyGaugeProps) {
  if (score === null || score === undefined) return null;

  const getScoreColor = (s: number) => {
    if (s >= 80) return "hsl(var(--verdict-true))";
    if (s >= 60) return "hsl(var(--verdict-mostly-true))";
    if (s >= 40) return "hsl(var(--verdict-mixed))";
    if (s >= 20) return "hsl(var(--verdict-mostly-false))";
    return "hsl(var(--verdict-false))";
  };

  const dimensions = {
    sm: { w: 40, h: 40, stroke: 4, text: "text-xs" },
    md: { w: 60, h: 60, stroke: 6, text: "text-base" },
    lg: { w: 80, h: 80, stroke: 8, text: "text-xl" },
  };

  const d = dimensions[size];
  const radius = (d.w - d.stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  const color = getScoreColor(score);

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: d.w, height: d.h }}>
      <svg className="transform -rotate-90 w-full h-full">
        {/* Track */}
        <circle
          cx={d.w / 2}
          cy={d.h / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={d.stroke}
          fill="transparent"
          className="text-muted/50"
        />
        {/* Progress */}
        <circle
          cx={d.w / 2}
          cy={d.h / 2}
          r={radius}
          stroke={color}
          strokeWidth={d.stroke}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center inset-0">
        <span className={cn("font-bold font-mono tracking-tighter", d.text, score >= 80 ? "text-[hsl(var(--verdict-true))]" : score <= 20 ? "text-[hsl(var(--verdict-false))]" : "text-foreground")}>
          {score}
        </span>
      </div>
    </div>
  );
}
