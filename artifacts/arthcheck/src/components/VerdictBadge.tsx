import { cn } from "@/lib/utils";

type Verdict = 'true' | 'mostly_true' | 'mixed' | 'mostly_false' | 'false' | 'unverifiable' | null | undefined | string;

interface VerdictBadgeProps {
  verdict: Verdict;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function VerdictBadge({ verdict, size = 'md', className }: VerdictBadgeProps) {
  if (!verdict) {
    return (
      <span className={cn(
        "inline-flex items-center justify-center font-bold uppercase tracking-widest rounded-sm bg-muted text-muted-foreground border border-border/50",
        size === 'sm' && "px-2 py-0.5 text-[10px]",
        size === 'md' && "px-3 py-1 text-xs",
        size === 'lg' && "px-4 py-1.5 text-sm",
        className
      )}>
        Pending
      </span>
    );
  }

  const v = verdict.toLowerCase();
  
  let bgColor = "bg-muted";
  let textColor = "text-foreground";
  
  // Maps to the CSS variables defined in index.css
  if (v === 'true') {
    bgColor = "bg-[hsl(var(--verdict-true))]";
    textColor = "text-white";
  } else if (v === 'mostly_true') {
    bgColor = "bg-[hsl(var(--verdict-mostly-true))]";
    textColor = "text-white";
  } else if (v === 'mixed') {
    bgColor = "bg-[hsl(var(--verdict-mixed))]";
    textColor = "text-white";
  } else if (v === 'mostly_false') {
    bgColor = "bg-[hsl(var(--verdict-mostly-false))]";
    textColor = "text-white";
  } else if (v === 'false') {
    bgColor = "bg-[hsl(var(--verdict-false))]";
    textColor = "text-white";
  } else if (v === 'unverifiable') {
    bgColor = "bg-[hsl(var(--verdict-unverifiable))]";
    textColor = "text-white";
  }

  return (
    <span className={cn(
      "inline-flex items-center justify-center font-bold uppercase tracking-widest rounded-sm shadow-sm",
      bgColor,
      textColor,
      size === 'sm' && "px-2 py-0.5 text-[10px]",
      size === 'md' && "px-3 py-1 text-xs",
      size === 'lg' && "px-4 py-1.5 text-sm",
      className
    )}>
      {v.replace('_', ' ')}
    </span>
  );
}
