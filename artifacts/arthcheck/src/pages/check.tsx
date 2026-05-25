import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetCheck,
  getGetCheckQueryKey,
  useListChecks,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  RadialBarChart, RadialBar, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, Cell, CartesianGrid,
  PieChart, Pie,
} from "recharts";
import { cn } from "@/lib/utils";
import {
  Loader2, AlertCircle, ExternalLink, ShieldAlert, ChevronLeft,
  ChevronDown, ChevronUp, Zap, Share2, Copy, Check, MessageCircle,
  Twitter, AlertTriangle, Flag, BookOpen, PhoneCall, ShieldCheck,
  Globe, FileText, TrendingDown, BarChart2, Tag, Clock, Database,
  ArrowRight, CheckCircle, XCircle, HelpCircle, MinusCircle,
} from "lucide-react";

// ── Verdict metadata ──────────────────────────────────────────────────────────

type Verdict = "true" | "mostly_true" | "mixed" | "mostly_false" | "false" | "unverifiable";

const VERDICT_META: Record<string, {
  label: string; emoji: string; short: string;
  bg: string; text: string; border: string;
  heroBg: string; heroText: string; chartColor: string;
}> = {
  true: {
    label: "Verified True", emoji: "✅", short: "TRUE",
    bg: "bg-emerald-100", text: "text-emerald-800", border: "border-emerald-300",
    heroBg: "from-emerald-600 via-green-700 to-emerald-800",
    heroText: "text-white", chartColor: "#10b981",
  },
  mostly_true: {
    label: "Mostly True", emoji: "🟡", short: "MOSTLY TRUE",
    bg: "bg-lime-100", text: "text-lime-800", border: "border-lime-300",
    heroBg: "from-lime-500 via-green-600 to-lime-700",
    heroText: "text-white", chartColor: "#84cc16",
  },
  mixed: {
    label: "Mixed / Misleading", emoji: "🟠", short: "MIXED",
    bg: "bg-amber-100", text: "text-amber-800", border: "border-amber-300",
    heroBg: "from-amber-500 via-orange-500 to-amber-600",
    heroText: "text-white", chartColor: "#f59e0b",
  },
  mostly_false: {
    label: "Mostly False", emoji: "🔴", short: "MOSTLY FALSE",
    bg: "bg-orange-100", text: "text-orange-800", border: "border-orange-300",
    heroBg: "from-orange-600 via-red-600 to-orange-700",
    heroText: "text-white", chartColor: "#f97316",
  },
  false: {
    label: "False / Fabricated", emoji: "❌", short: "FALSE",
    bg: "bg-red-100", text: "text-red-800", border: "border-red-300",
    heroBg: "from-red-700 via-rose-800 to-red-900",
    heroText: "text-white", chartColor: "#ef4444",
  },
  unverifiable: {
    label: "Unverifiable", emoji: "❓", short: "UNVERIFIABLE",
    bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-300",
    heroBg: "from-gray-500 via-slate-600 to-gray-700",
    heroText: "text-white", chartColor: "#6b7280",
  },
};

const claimChartColor = (v: string | null | undefined) =>
  VERDICT_META[v ?? ""]?.chartColor ?? "#6b7280";

const CLAIM_TYPE_LABELS: Record<string, string> = {
  statistical: "Statistical", attribution: "Attribution",
  event: "Event", causal: "Causal", predictive: "Predictive",
  legal: "Legal", general: "General",
};

// ── Utility helpers ───────────────────────────────────────────────────────────

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

function shortUrl(url: string) {
  try { return new URL(url).hostname.replace("www.", ""); } catch { return url; }
}

// ── Animated counting number ──────────────────────────────────────────────────

function CountUp({ target, duration = 1200 }: { target: number; duration?: number }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = target / (duration / 16);
    const timer = setInterval(() => {
      start = Math.min(start + step, target);
      setValue(Math.round(start));
      if (start >= target) clearInterval(timer);
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return <>{value}</>;
}

// ── Claim type badge ──────────────────────────────────────────────────────────

function ClaimTypePill({ type }: { type: string | null | undefined }) {
  if (!type) return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/20 border border-white/30 text-white/90">
      <Tag className="w-2.5 h-2.5" />
      {CLAIM_TYPE_LABELS[type] ?? type}
    </span>
  );
}

// ── Claim score mini-badge ────────────────────────────────────────────────────

function ScorePill({ score, verdict }: { score: number | null | undefined; verdict: string | null | undefined }) {
  const color = claimChartColor(verdict);
  return (
    <span className="inline-flex items-center font-mono font-bold text-sm px-2.5 py-0.5 rounded-full border"
      style={{ backgroundColor: `${color}20`, color, borderColor: `${color}50` }}>
      {score ?? "—"}
    </span>
  );
}

// ── Expandable claim card ─────────────────────────────────────────────────────

function ClaimCard({ claim, index }: { claim: any; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const meta = VERDICT_META[claim.verdict ?? ""] ?? VERDICT_META.unverifiable;
  const redFlags = parseJsonArray(claim.redFlags);
  const sourceLinks = parseJsonArray(claim.sourceLinks);
  const sourcesChecked = parseJsonArray(claim.sourcesChecked);

  return (
    <div className={cn("rounded-2xl border overflow-hidden transition-shadow", open ? "shadow-md" : "shadow-sm hover:shadow-md")}>
      {/* Header */}
      <button
        className="w-full text-left p-5 flex items-start gap-4 bg-card hover:bg-muted/30 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <span className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5 border", meta.bg, meta.text, meta.border)}>
          {index + 1}
        </span>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider", meta.bg, meta.text)}>
              {meta.emoji} {meta.short}
            </span>
            <ClaimTypePill type={claim.claimType} />
            {claim.confidenceScore != null && (
              <span className="text-[10px] text-muted-foreground border border-border/50 rounded px-1.5 py-0.5 font-mono">
                {claim.confidenceScore}% confidence
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-foreground leading-snug pr-4">{claim.claimText}</p>
        </div>
        <span className="text-muted-foreground flex-shrink-0 mt-1">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {/* Expanded body */}
      {open && (
        <div className="border-t border-border/40 bg-card/60 p-5 space-y-5">
          {claim.explanation && (
            <p className="text-sm text-foreground/80 leading-relaxed">{claim.explanation}</p>
          )}

          {/* Figures */}
          {(claim.claimedFigure || claim.verifiedFigure) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/50 rounded-xl p-4 border border-border/40">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5 font-semibold">Claimed</div>
                <div className="font-mono text-base text-foreground/80 font-semibold">{claim.claimedFigure || "—"}</div>
              </div>
              <div className="bg-primary/5 rounded-xl p-4 border border-primary/20">
                <div className="text-[10px] uppercase tracking-widest text-primary/70 mb-1.5 font-semibold">Verified</div>
                <div className="font-mono text-base text-primary font-bold">{claim.verifiedFigure || "—"}</div>
              </div>
              {claim.deviationPct != null && claim.deviationPct > 0 && (
                <div className="col-span-2 flex items-center gap-2 pt-1">
                  <TrendingDown className={cn("w-4 h-4 flex-shrink-0", claim.deviationPct > 50 ? "text-destructive" : claim.deviationPct > 20 ? "text-orange-500" : "text-amber-500")} />
                  <span className={cn("text-sm font-semibold", claim.deviationPct > 50 ? "text-destructive" : claim.deviationPct > 20 ? "text-orange-600" : "text-amber-600")}>
                    {claim.deviationPct.toFixed(1)}% deviation —{" "}
                    {claim.deviationPct > 50 ? "Fabricated Figure" : claim.deviationPct > 20 ? "Significant Distortion" : "Numerical Inaccuracy"}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Red flags */}
          {redFlags.length > 0 && (
            <div className="bg-orange-50 dark:bg-orange-950/20 rounded-xl p-4 border border-orange-200/60">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-orange-700 font-semibold mb-3">
                <Flag className="w-3 h-3" /> Red Flags Detected
              </div>
              <div className="space-y-1.5">
                {redFlags.map((f, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-orange-800 dark:text-orange-300">
                    <span className="text-orange-500 font-bold mt-0.5">🚩</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sources checked */}
          {sourcesChecked.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                <Database className="w-3 h-3" /> Sources Cross-Referenced
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sourcesChecked.map((s, i) => (
                  <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-muted border border-border/50 text-muted-foreground font-medium">{s}</span>
                ))}
              </div>
            </div>
          )}

          {/* Source links */}
          {sourceLinks.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold flex items-center gap-1.5">
                  <Globe className="w-3 h-3" /> Supporting Sources
                </div>
                {claim.primarySourceTrustScore != null && (
                  <span className="text-[10px] font-mono text-muted-foreground">
                    Primary trust: <strong>{claim.primarySourceTrustScore}/100</strong>
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {sourceLinks.map((url: string, i: number) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline w-fit">
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    {shortUrl(url)}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Analysis progress screen ──────────────────────────────────────────────────

const PROGRESS_STEPS = [
  "Parsing and extracting individual claims...",
  "Beginning verification...",
  "Verifying claims against official sources...",
  "Compiling manipulation analysis and final verdict...",
  "Saving results to database...",
  "Saving claim-by-claim breakdown...",
];

function AnalyzingScreen({
  checkId, progressMsg, claimCount, claimProgress,
}: {
  checkId: number; progressMsg: string;
  claimCount: number | null; claimProgress: { current: number; total: number } | null;
}) {
  const activeIdx = PROGRESS_STEPS.findIndex((s) => s === progressMsg);
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <div className="text-xs text-muted-foreground font-mono mb-8 uppercase tracking-wider text-center">
          RECORD #{checkId.toString().padStart(6, "0")} — ANALYZING
        </div>
        <div className="bg-white rounded-3xl border border-border shadow-xl p-10 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 relative">
            <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-ping" />
            <ShieldAlert className="w-9 h-9 text-primary" />
          </div>
          <h2 className="text-2xl font-serif font-bold mb-2">Analysis in Progress</h2>
          <p className="text-muted-foreground text-sm mb-8">
            Cross-referencing against government portals, financial data, scientific databases, and journalistic archives.
          </p>

          {claimCount && (
            <div className="mb-6 bg-muted/40 rounded-xl p-4 border border-border/40 text-left">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Claims identified</span>
                <span className="font-bold font-mono text-primary text-lg">{claimCount}</span>
              </div>
              {claimProgress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Verifying {claimProgress.current} of {claimProgress.total}</span>
                    <span className="font-mono">{Math.round((claimProgress.current / claimProgress.total) * 100)}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${(claimProgress.current / claimProgress.total) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2 text-left mb-6">
            {PROGRESS_STEPS.map((step, i) => {
              const isDone = activeIdx > i;
              const isCurrent = activeIdx === i;
              return (
                <div key={step} className={cn("flex items-center gap-3 text-sm transition-all duration-300", isCurrent ? "text-primary font-medium" : isDone ? "text-muted-foreground/50" : "text-muted-foreground/25")}>
                  <div className={cn("w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0", isCurrent ? "border-primary bg-primary/10" : isDone ? "border-muted-foreground/30 bg-muted" : "border-muted/30")}>
                    {isDone ? <Check className="w-3 h-3" /> : isCurrent ? <span className="w-2 h-2 rounded-full bg-primary animate-pulse" /> : <span className="w-2 h-2 rounded-full bg-muted/50" />}
                  </div>
                  <span className="truncate">{step}</span>
                </div>
              );
            })}
          </div>

          <div className="bg-muted/40 rounded-lg p-3 font-mono text-xs border flex items-center gap-2">
            <span className="text-primary animate-pulse">_</span>
            <span className="text-muted-foreground truncate">{progressMsg || "Initializing analysis pipeline..."}</span>
          </div>

          <p className="text-xs text-muted-foreground mt-6">Multi-layer verification takes 20–60 seconds. Please wait.</p>
        </div>
      </div>
    </div>
  );
}

// ── Annotated original text ───────────────────────────────────────────────────

const HIGHLIGHT_CLASSES: Record<string, string> = {
  true: "bg-emerald-100 text-emerald-900 rounded",
  mostly_true: "bg-lime-100 text-lime-900 rounded",
  mixed: "bg-amber-100 text-amber-900 rounded",
  mostly_false: "bg-orange-100 text-orange-900 rounded",
  false: "bg-red-100 text-red-900 rounded",
  unverifiable: "bg-gray-100 text-gray-700 rounded",
};

function AnnotatedText({ content, claims }: { content: string; claims: any[] }) {
  const used = new Set<number>();
  const sorted = [...claims]
    .map((c, i) => ({ ...c, _idx: i }))
    .sort((a, b) => (b.claimText?.length ?? 0) - (a.claimText?.length ?? 0));

  let segments: { text: string; verdict: string | null }[] = [{ text: content, verdict: null }];

  for (const claim of sorted) {
    if (used.has(claim._idx)) continue;
    const snippet = claim.claimText?.slice(0, 50);
    if (!snippet) continue;
    const next: typeof segments = [];
    let matched = false;
    for (const seg of segments) {
      if (seg.verdict !== null) { next.push(seg); continue; }
      const pos = seg.text.indexOf(snippet);
      if (pos === -1) { next.push(seg); continue; }
      matched = true;
      const end = pos + claim.claimText.length;
      if (pos > 0) next.push({ text: seg.text.slice(0, pos), verdict: null });
      next.push({ text: seg.text.slice(pos, end), verdict: claim.verdict });
      if (end < seg.text.length) next.push({ text: seg.text.slice(end), verdict: null });
    }
    if (matched) { segments = next; used.add(claim._idx); }
  }

  return (
    <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap">
      {segments.map((seg, i) =>
        seg.verdict ? (
          <span key={i} title={VERDICT_META[seg.verdict]?.label ?? seg.verdict}
            className={cn("px-0.5 cursor-help", HIGHLIGHT_CLASSES[seg.verdict] ?? "")}>
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </p>
  );
}

// ── Verdict icon helper ───────────────────────────────────────────────────────

function VerdictIcon({ verdict }: { verdict: string | null | undefined }) {
  const k = verdict ?? "";
  if (k === "true") return <CheckCircle className="w-4 h-4 text-emerald-600" />;
  if (k === "mostly_true") return <CheckCircle className="w-4 h-4 text-lime-600" />;
  if (k === "mixed") return <MinusCircle className="w-4 h-4 text-amber-500" />;
  if (k === "mostly_false") return <XCircle className="w-4 h-4 text-orange-500" />;
  if (k === "false") return <XCircle className="w-4 h-4 text-red-600" />;
  return <HelpCircle className="w-4 h-4 text-gray-400" />;
}

// ── Main result page ──────────────────────────────────────────────────────────

export function CheckResult() {
  const { id } = useParams();
  const checkId = Number(id);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [progressMsg, setProgressMsg] = useState("");
  const [claimCount, setClaimCount] = useState<number | null>(null);
  const [claimProgress, setClaimProgress] = useState<{ current: number; total: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const heroRef = useRef<HTMLDivElement>(null);
  const isAnalyzing = useRef(false);

  const { data: check, isLoading, error } = useGetCheck(checkId, {
    query: {
      enabled: !!checkId,
      queryKey: getGetCheckQueryKey(checkId),
      refetchInterval: (data) => (data?.status === "analyzing" || data?.status === "pending" ? 4000 : false),
    },
  });

  const { data: related } = useListChecks(
    { limit: 4 },
    { query: { enabled: !!checkId } }
  );
  const relatedChecks = (related ?? []).filter((c: any) => c.id !== checkId && c.status === "completed").slice(0, 3);

  // SSE analysis trigger
  useEffect(() => {
    if (!check) return;
    if ((check.status === "pending" || check.status === "analyzing") && !isAnalyzing.current) {
      isAnalyzing.current = true;
      fetch(`/api/checks/${checkId}/analyze`, { method: "POST" })
        .then(async (res) => {
          const reader = res.body?.getReader();
          if (!reader) return;
          const dec = new TextDecoder();
          let buf = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              try {
                const data = JSON.parse(line.slice(6));
                if (data.progress) setProgressMsg(data.progress);
                if (data.claimCount) setClaimCount(data.claimCount);
                if (data.claimIndex !== undefined && data.claimCount)
                  setClaimProgress({ current: data.claimIndex + 1, total: data.claimCount });
                if (data.done)
                  queryClient.invalidateQueries({ queryKey: getGetCheckQueryKey(checkId) });
              } catch { /* ignore */ }
            }
          }
        })
        .catch(() => {})
        .finally(() => { isAnalyzing.current = false; });
    }
  }, [check, checkId, queryClient]);

  // Sticky header trigger
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setStickyVisible(!e.isIntersecting), { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [check]);

  const handleCopy = useCallback(() => {
    const txt = `${check?.shareableVerdict ?? check?.summary ?? "Fact-checked by ArthCheck"} — ${window.location.href}`;
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [check]);

  const handleWhatsApp = useCallback(() => {
    const txt = encodeURIComponent(`*ArthCheck Fact-Check*\n\n${check?.shareableVerdict ?? ""}\n\nFull report: ${window.location.href}`);
    window.open(`https://wa.me/?text=${txt}`, "_blank");
  }, [check]);

  const handleTwitter = useCallback(() => {
    const txt = encodeURIComponent(`${check?.shareableVerdict ?? ""} — Verified by @ArthCheck\n\n${window.location.href}`);
    window.open(`https://twitter.com/intent/tweet?text=${txt}`, "_blank");
  }, [check]);

  // Loading / error states
  if (isLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <p className="text-muted-foreground animate-pulse">Loading record...</p>
    </div>
  );

  if (error || !check) return (
    <div className="container mx-auto px-4 py-24 text-center max-w-lg">
      <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
      <h2 className="text-2xl font-bold mb-2">Not Found</h2>
      <p className="text-muted-foreground mb-6">This fact-check record could not be found.</p>
      <button onClick={() => setLocation("/")} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted transition-colors">
        <ChevronLeft className="w-4 h-4" /> Back to home
      </button>
    </div>
  );

  if (check.status === "failed") return (
    <div className="container mx-auto px-4 py-24 text-center max-w-lg">
      <AlertCircle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
      <h2 className="text-2xl font-bold mb-2">Analysis Failed</h2>
      <p className="text-muted-foreground mb-6">Something went wrong. Please try again.</p>
      <button onClick={() => setLocation("/")} className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
        <ChevronLeft className="w-4 h-4" /> Try again
      </button>
    </div>
  );

  if (check.status !== "completed") return (
    <AnalyzingScreen checkId={checkId} progressMsg={progressMsg} claimCount={claimCount} claimProgress={claimProgress} />
  );

  // ── Data prep ──────────────────────────────────────────────────────────────
  const claims = check.claims ?? [];
  const meta = VERDICT_META[check.verdict ?? ""] ?? VERDICT_META.unverifiable;
  const manipTactics = check.manipulationTactics
    ? check.manipulationTactics.split(" | ").filter(Boolean)
    : [];

  // Donut chart data: count claims by verdict bucket
  const verdictBuckets: Record<string, number> = {};
  for (const c of claims) {
    const v = c.verdict ?? "unverifiable";
    verdictBuckets[v] = (verdictBuckets[v] ?? 0) + 1;
  }
  const donutData = Object.entries(verdictBuckets).map(([v, count]) => ({
    name: VERDICT_META[v]?.label ?? v,
    value: Math.round((count / claims.length) * 100),
    fill: VERDICT_META[v]?.chartColor ?? "#6b7280",
  }));

  // Claim bar chart
  const claimBarData = claims.map((c, i) => ({
    name: `Claim ${i + 1}`,
    score: c.confidenceScore ?? 0,
    fill: claimChartColor(c.verdict),
  }));

  // Numerical comparison data
  const numericalClaims = claims.filter(
    (c) => c.claimedFigure && c.verifiedFigure && c.claimType === "statistical"
  );
  const compData = numericalClaims.slice(0, 3).map((c) => ({
    name: `Claim ${claims.indexOf(c) + 1}`,
    Claimed: parseFloat(c.claimedFigure?.replace(/[^0-9.]/g, "") ?? "0") || 1,
    Actual: parseFloat(c.verifiedFigure?.replace(/[^0-9.]/g, "") ?? "0") || 1,
  }));

  const isFalsy = ["false", "mostly_false"].includes(check.verdict ?? "");
  const isGood = ["true", "mostly_true"].includes(check.verdict ?? "");

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">

      {/* ── Sticky floating header (appears after hero leaves viewport) ── */}
      <div className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        stickyVisible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
      )}>
        <div className={cn("bg-gradient-to-r px-6 py-3 flex items-center justify-between shadow-lg", meta.heroBg)}>
          <div className="flex items-center gap-3 text-white">
            <span className="font-bold text-lg">{meta.emoji}</span>
            <span className="font-bold uppercase tracking-widest text-sm">{meta.short}</span>
            <span className="text-white/70 text-sm">·</span>
            <span className="font-mono font-bold text-xl">{check.accuracyScore}<span className="text-sm font-normal opacity-70">%</span></span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleWhatsApp} className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><MessageCircle className="w-4 h-4" /></button>
            <button onClick={handleTwitter} className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"><Twitter className="w-4 h-4" /></button>
            <button onClick={handleCopy} className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* ── Section A: Verdict Hero Banner ─────────────────────────────── */}
      <div ref={heroRef} className={cn("bg-gradient-to-br relative overflow-hidden", meta.heroBg)}>
        {/* Decorative pattern */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0, rgba(255,255,255,0.05) 1px, transparent 0, transparent 50%)",
          backgroundSize: "20px 20px",
        }} />
        <div className="relative container mx-auto px-4 py-14 md:py-20 max-w-5xl">
          {/* Nav row */}
          <div className="flex items-center justify-between mb-10">
            <button onClick={() => setLocation("/")} className="flex items-center gap-1.5 text-white/70 hover:text-white text-sm transition-colors">
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <span className="text-white/50 font-mono text-xs uppercase tracking-wider">
              RECORD #{check.id.toString().padStart(6, "0")} · {new Date(check.createdAt).toLocaleDateString()}
            </span>
          </div>

          {/* Verdict + Score */}
          <div className="flex flex-col items-center text-center mb-10">
            <div className="mb-4 inline-flex items-center gap-3 bg-black/20 rounded-full px-5 py-2 border border-white/20">
              <span className="text-2xl">{meta.emoji}</span>
              <span className="text-white font-black uppercase tracking-[0.2em] text-lg md:text-2xl">
                {meta.label}
              </span>
            </div>

            {/* Animated score */}
            <div className="relative mb-6">
              <div className="text-[6rem] md:text-[8rem] font-black text-white leading-none tabular-nums drop-shadow-2xl">
                <CountUp target={check.accuracyScore ?? 0} />
                <span className="text-3xl md:text-4xl font-bold text-white/60 ml-1">%</span>
              </div>
              <div className="text-white/60 text-sm uppercase tracking-widest font-medium">Accuracy Score</div>
            </div>

            {/* Shareable snippet */}
            {check.shareableVerdict && (
              <p className="text-white/85 text-base md:text-lg max-w-2xl leading-relaxed mb-8 italic">
                "{check.shareableVerdict}"
              </p>
            )}

            {/* Share buttons */}
            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={handleWhatsApp} className="flex items-center gap-2 bg-[#25D366] hover:bg-[#20b959] text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-lg">
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </button>
              <button onClick={handleTwitter} className="flex items-center gap-2 bg-black hover:bg-gray-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-lg">
                <Twitter className="w-4 h-4" /> Share on X
              </button>
              <button onClick={handleCopy} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 border border-white/30 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-lg">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied!" : "Copy Link"}
              </button>
            </div>
          </div>

          {/* Meta strip */}
          <div className="flex flex-wrap justify-center gap-6 text-white/60 text-xs font-medium border-t border-white/10 pt-6">
            <span className="flex items-center gap-1.5"><BarChart2 className="w-3.5 h-3.5" />{claims.length} claims analyzed</span>
            {check.sourceTrustScore != null && <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" />Source trust: {check.sourceTrustScore}/100</span>}
            {check.processingTimeMs != null && <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{(check.processingTimeMs / 1000).toFixed(1)}s analysis</span>}
            {manipTactics.length > 0 && <span className="flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{manipTactics.length} tactics detected</span>}
          </div>
        </div>
      </div>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="container mx-auto px-4 py-10 max-w-5xl space-y-10">

        {/* ── Section B: Accuracy Dashboard ─────────────────────────────── */}
        <section>
          <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
            <BarChart2 className="w-4 h-4" /> Accuracy Dashboard
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

            {/* Donut — claim distribution */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Claim Distribution</div>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                    {donutData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => `${v}%`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {donutData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.fill }} />
                      <span className="text-muted-foreground">{d.name}</span>
                    </span>
                    <span className="font-mono font-bold">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Horizontal bars — per claim */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Claim Scores</div>
              <div className="space-y-3">
                {claimBarData.map((d, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground font-medium">Claim {i + 1}</span>
                      <span className="font-mono font-bold">{d.score}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${d.score}%`, background: d.fill }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Numerical comparison or summary stats */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              {compData.length > 0 ? (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Claimed vs. Actual</div>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={compData} layout="vertical" margin={{ left: 8, right: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="name" width={48} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="Claimed" fill="#f97316" radius={[0, 4, 4, 0]} />
                      <Bar dataKey="Actual" fill="#10b981" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex gap-4 mt-2 justify-center text-xs">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400" />Claimed</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Actual</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Analysis Summary</div>
                  <div className="space-y-4">
                    {[
                      { label: "Accuracy Score", value: check.accuracyScore ?? 0, color: meta.chartColor },
                      { label: "Source Trust", value: check.sourceTrustScore ?? 0, color: "#6366f1" },
                      { label: "Avg Confidence", value: claims.length > 0 ? Math.round(claims.reduce((s, c) => s + (c.confidenceScore ?? 0), 0) / claims.length) : 0, color: "#06b6d4" },
                    ].map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">{item.label}</span>
                          <span className="font-mono font-bold">{item.value}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${item.value}%`, background: item.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ── Section E: Annotated Original Message ─────────────────────── */}
        <section className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border/40 bg-muted/30 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <FileText className="w-4 h-4" /> Original Message — Annotated
            </h2>
            <div className="flex flex-wrap gap-2 text-[10px]">
              {Object.entries(VERDICT_META).slice(0, 5).map(([k, v]) => (
                <span key={k} className={cn("px-1.5 py-0.5 rounded font-medium", v.bg, v.text)}>{v.short}</span>
              ))}
            </div>
          </div>
          <div className="p-6">
            <AnnotatedText content={check.content} claims={claims} />
            <p className="text-[10px] text-muted-foreground mt-4 border-t border-border/30 pt-3">
              Highlighted segments correspond to extracted claims. Hover for verdict label. Annotated by ArthCheck.
            </p>
          </div>
        </section>

        {/* ── Section C: Claim-by-Claim Breakdown ────────────────────────── */}
        <section>
          <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> Claim-by-Claim Breakdown
            <span className="ml-auto text-sm font-sans font-normal normal-case">{claims.length} claim{claims.length !== 1 ? "s" : ""}</span>
          </h2>
          <div className="space-y-4">
            {claims.map((claim, i) => <ClaimCard key={claim.id} claim={claim} index={i} />)}
          </div>
        </section>

        {/* ── Section D: Red Flags Panel ─────────────────────────────────── */}
        {manipTactics.length > 0 && (
          <section className="bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 rounded-2xl border border-red-200/60 dark:border-red-900/40 p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-widest text-red-800 dark:text-red-400 mb-6 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Manipulation Tactics Detected
              <span className="ml-auto text-xs font-mono bg-red-200/60 text-red-800 px-2 py-0.5 rounded-full">{manipTactics.length} found</span>
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {manipTactics.map((tactic, i) => {
                const [namePart, ...rest] = tactic.split(":");
                const explanation = rest.join(":").trim();
                return (
                  <div key={i} className="bg-white/60 dark:bg-black/10 rounded-xl p-4 border border-red-200/40">
                    <div className="flex items-start gap-2.5 mb-2">
                      <span className="text-lg flex-shrink-0">🚩</span>
                      <span className="font-bold text-sm text-red-900 dark:text-red-300">{namePart.trim()}</span>
                    </div>
                    {explanation && (
                      <p className="text-sm text-red-800/70 dark:text-red-300/70 leading-relaxed pl-8">{explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ── Section F: Real Sources Panel ──────────────────────────────── */}
        {claims.some((c) => parseJsonArray(c.sourceLinks).length > 0) && (
          <section>
            <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
              <Globe className="w-4 h-4" /> What the Official Sources Say
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {claims.flatMap((claim) => {
                const links = parseJsonArray(claim.sourceLinks);
                const checked = parseJsonArray(claim.sourcesChecked);
                return links.slice(0, 2).map((url, i) => {
                  const confirms = ["true", "mostly_true"].includes(claim.verdict ?? "");
                  return (
                    <div key={`${claim.id}-${i}`} className="bg-card rounded-xl border border-border p-4 flex gap-3 items-start hover:shadow-sm transition-shadow">
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                        <Globe className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-sm truncate">{shortUrl(url)}</span>
                          {claim.primarySourceTrustScore != null && (
                            <span className="text-[10px] font-mono bg-muted text-muted-foreground rounded px-1.5 py-0.5 flex-shrink-0">
                              Trust {claim.primarySourceTrustScore}/100
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          Re: "{claim.claimText.slice(0, 60)}..."
                        </p>
                        <div className="flex items-center justify-between">
                          <span className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full", confirms ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700")}>
                            {confirms ? "✓ Confirms claim" : "✗ Contradicts claim"}
                          </span>
                          <a href={url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                            View <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                });
              }).slice(0, 6)}
            </div>
          </section>
        )}

        {/* ── Section G: Verdict Summary ─────────────────────────────────── */}
        {check.summary && (
          <section className="bg-muted/30 rounded-2xl border border-border/40 p-6">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Expert Summary
            </h2>
            <p className="leading-relaxed text-foreground/85 text-base">{check.summary}</p>
          </section>
        )}

        {/* ── Section H: What to Do Next ─────────────────────────────────── */}
        <section>
          <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
            <ArrowRight className="w-4 h-4" /> What To Do Next
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {isFalsy && (
              <div className="bg-red-50 dark:bg-red-950/20 rounded-2xl border border-red-200/50 p-5">
                <div className="w-10 h-10 rounded-xl bg-red-200/60 flex items-center justify-center mb-3">
                  <XCircle className="w-5 h-5 text-red-700" />
                </div>
                <h3 className="font-bold text-sm text-red-900 dark:text-red-300 mb-2">Don't Spread It</h3>
                <p className="text-xs text-red-800/70 dark:text-red-300/70 leading-relaxed">
                  This claim contains false or misleading information. Forwarding it contributes to misinformation. Archive it instead.
                </p>
              </div>
            )}
            <div className="bg-orange-50 dark:bg-orange-950/20 rounded-2xl border border-orange-200/50 p-5">
              <div className="w-10 h-10 rounded-xl bg-orange-200/60 flex items-center justify-center mb-3">
                <PhoneCall className="w-5 h-5 text-orange-700" />
              </div>
              <h3 className="font-bold text-sm text-orange-900 dark:text-orange-300 mb-2">Report It</h3>
              <p className="text-xs text-orange-800/70 dark:text-orange-300/70 leading-relaxed mb-3">
                Report false information to authorities and platforms.
              </p>
              <div className="space-y-1.5">
                <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-orange-700 hover:underline">
                  <ExternalLink className="w-3 h-3" /> India Cyber Crime Portal
                </a>
                <a href="https://www.whatsapp.com/legal/updates/terms-of-service/?lang=en" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-orange-700 hover:underline">
                  <ExternalLink className="w-3 h-3" /> Report on WhatsApp
                </a>
              </div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/20 rounded-2xl border border-blue-200/50 p-5">
              <div className="w-10 h-10 rounded-xl bg-blue-200/60 flex items-center justify-center mb-3">
                <BookOpen className="w-5 h-5 text-blue-700" />
              </div>
              <h3 className="font-bold text-sm text-blue-900 dark:text-blue-300 mb-2">Read the Real Story</h3>
              <p className="text-xs text-blue-800/70 dark:text-blue-300/70 leading-relaxed mb-3">
                Get accurate information from verified sources.
              </p>
              <div className="space-y-1.5">
                {["pib.gov.in", "mospi.gov.in", "rbi.org.in"].map((src) => (
                  <a key={src} href={`https://${src}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-blue-700 hover:underline">
                    <ExternalLink className="w-3 h-3" /> {src}
                  </a>
                ))}
              </div>
            </div>
            <div className="bg-primary/5 rounded-2xl border border-primary/20 p-5">
              <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center mb-3">
                <Zap className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-bold text-sm text-foreground mb-2">Verify Another Claim</h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                Paste any forward, article, or claim into ArthCheck for instant verification.
              </p>
              <button onClick={() => setLocation("/")} className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
                Go to ArthCheck <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </section>

        {/* ── Section I: Related Fact-Checks ─────────────────────────────── */}
        {relatedChecks.length > 0 && (
          <section>
            <h2 className="text-lg font-bold uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Related Fact-Checks
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {relatedChecks.map((rc: any) => {
                const rm = VERDICT_META[rc.verdict ?? ""] ?? VERDICT_META.unverifiable;
                return (
                  <button key={rc.id} onClick={() => setLocation(`/check/${rc.id}`)}
                    className="text-left bg-card rounded-2xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all group">
                    <div className="flex items-center gap-2 mb-3">
                      <VerdictIcon verdict={rc.verdict} />
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded", rm.bg, rm.text)}>
                        {rm.short}
                      </span>
                      {rc.accuracyScore != null && (
                        <span className="ml-auto font-mono text-sm font-bold" style={{ color: rm.chartColor }}>
                          {rc.accuracyScore}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-foreground/80 line-clamp-3 leading-snug group-hover:text-foreground transition-colors">
                      {rc.content}
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-xs text-primary font-medium">
                      View Report <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
