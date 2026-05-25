import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useGetCheck, getGetCheckQueryKey } from "@workspace/api-client-react";
import { VerdictBadge } from "@/components/VerdictBadge";
import { AccuracyGauge } from "@/components/AccuracyGauge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  AlertCircle,
  Link as LinkIcon,
  ExternalLink,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Share2,
  ChevronLeft,
  Zap,
  Tag,
  BarChart2,
  Clock,
  Shield,
  Database,
  TrendingDown,
  Copy,
  Check,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

// ── Helpers ───────────────────────────────────────────────────────────────────

const CLAIM_TYPE_META: Record<string, { label: string; color: string }> = {
  statistical:  { label: "Statistical",  color: "bg-blue-100 text-blue-800 border-blue-200" },
  attribution:  { label: "Attribution",  color: "bg-violet-100 text-violet-800 border-violet-200" },
  event:        { label: "Event",        color: "bg-cyan-100 text-cyan-800 border-cyan-200" },
  causal:       { label: "Causal",       color: "bg-orange-100 text-orange-800 border-orange-200" },
  predictive:   { label: "Predictive",   color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  legal:        { label: "Legal",        color: "bg-rose-100 text-rose-800 border-rose-200" },
  general:      { label: "General",      color: "bg-gray-100 text-gray-700 border-gray-200" },
};

function ClaimTypeBadge({ type }: { type: string | null | undefined }) {
  if (!type) return null;
  const meta = CLAIM_TYPE_META[type] ?? CLAIM_TYPE_META.general;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border", meta.color)}>
      <Tag className="w-2.5 h-2.5" />
      {meta.label}
    </span>
  );
}

function ScoreBar({ score, label, className }: { score: number; label: string; className?: string }) {
  const color = score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-green-400" : score >= 40 ? "bg-amber-400" : score >= 20 ? "bg-orange-500" : "bg-red-500";
  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex justify-between items-center text-xs">
        <span className="text-muted-foreground font-medium">{label}</span>
        <span className="font-bold font-mono">{score}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-1000", color)} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function ProgressStepper({ status, steps }: { status: string; steps: string[] }) {
  return (
    <div className="space-y-2 w-full max-w-sm">
      {steps.map((step, i) => {
        const isCurrent = step === status;
        const isDone = steps.indexOf(status) > i;
        return (
          <div key={step} className={cn("flex items-center gap-3 text-sm transition-all", isCurrent ? "text-primary font-medium" : isDone ? "text-muted-foreground/60" : "text-muted-foreground/30")}>
            <div className={cn("w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 border", isCurrent ? "border-primary bg-primary/10" : isDone ? "border-muted-foreground/30 bg-muted/40" : "border-muted/40")}>
              {isDone ? <Check className="w-3 h-3" /> : isCurrent ? <span className="w-2 h-2 rounded-full bg-primary animate-pulse" /> : <span className="w-2 h-2 rounded-full bg-muted-foreground/20" />}
            </div>
            {step}
          </div>
        );
      })}
    </div>
  );
}

const ANALYSIS_STEPS = [
  "Parsing and extracting individual claims...",
  "Beginning verification...",
  "Verifying claims against official sources...",
  "Compiling manipulation analysis and final verdict...",
  "Saving results to database...",
  "Saving claim-by-claim breakdown...",
];

// ── Main Component ────────────────────────────────────────────────────────────

export function CheckResult() {
  const { id } = useParams();
  const checkId = Number(id);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [progressMsg, setProgressMsg] = useState<string>("");
  const [claimCount, setClaimCount] = useState<number | null>(null);
  const [claimProgress, setClaimProgress] = useState<{ current: number; total: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const isAnalyzing = useRef(false);

  const { data: check, isLoading, error } = useGetCheck(checkId, {
    query: {
      enabled: !!checkId,
      queryKey: getGetCheckQueryKey(checkId),
      refetchInterval: (data) => (data?.status === "analyzing" || data?.status === "pending" ? 4000 : false),
    },
  });

  useEffect(() => {
    if (!check) return;
    if ((check.status === "pending" || check.status === "analyzing") && !isAnalyzing.current) {
      isAnalyzing.current = true;

      fetch(`/api/checks/${checkId}/analyze`, { method: "POST" })
        .then(async (response) => {
          const reader = response.body?.getReader();
          if (!reader) return;
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              try {
                const data = JSON.parse(line.slice(6));
                if (data.progress) setProgressMsg(data.progress);
                if (data.claimCount) setClaimCount(data.claimCount);
                if (data.claimIndex !== undefined && data.claimCount) {
                  setClaimProgress({ current: data.claimIndex + 1, total: data.claimCount });
                }
                if (data.done) {
                  queryClient.invalidateQueries({ queryKey: getGetCheckQueryKey(checkId) });
                }
              } catch {
                // ignore partial chunk parse errors
              }
            }
          }
        })
        .catch(() => {})
        .finally(() => { isAnalyzing.current = false; });
    }
  }, [check, checkId, queryClient]);

  const handleCopyVerdict = () => {
    if (!check?.shareableVerdict) return;
    navigator.clipboard.writeText(`${check.shareableVerdict} — Verified by ArthCheck: ${window.location.href}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">Loading record...</p>
      </div>
    );
  }

  if (error || !check) {
    return (
      <div className="container mx-auto px-4 py-24 text-center max-w-lg">
        <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Analysis Not Found</h2>
        <p className="text-muted-foreground mb-6">This fact-check could not be found or an error occurred.</p>
        <Button onClick={() => setLocation("/")} variant="outline" className="gap-2">
          <ChevronLeft className="w-4 h-4" /> Back to home
        </Button>
      </div>
    );
  }

  const isComplete = check.status === "completed";
  const isFailed = check.status === "failed";

  // ── Analyzing State ────────────────────────────────────────────────────────
  if (!isComplete && !isFailed) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <div className="text-xs text-muted-foreground font-mono mb-8 uppercase tracking-wider">
          RECORD #{check.id.toString().padStart(6, "0")}
        </div>

        <div className="bg-card border border-border rounded-2xl p-8 shadow-sm mb-6">
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-5 relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-ping" />
              <ShieldAlert className="w-9 h-9 text-primary" />
            </div>
            <h2 className="text-2xl font-serif font-bold mb-2">Analysis in Progress</h2>
            <p className="text-muted-foreground text-sm max-w-sm">
              Our engine is cross-referencing this claim against government portals, financial data, scientific databases, and journalistic archives.
            </p>
          </div>

          {/* Live progress */}
          {claimCount && (
            <div className="mb-6 bg-muted/40 rounded-lg p-4 border border-border/40">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Claims Found</span>
                <span className="font-bold font-mono text-primary">{claimCount}</span>
              </div>
              {claimProgress && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Verifying claim {claimProgress.current} of {claimProgress.total}</span>
                    <span>{Math.round((claimProgress.current / claimProgress.total) * 100)}%</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${(claimProgress.current / claimProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <ProgressStepper status={progressMsg} steps={ANALYSIS_STEPS} />

          <div className="mt-6 bg-muted/40 rounded-lg p-3 font-mono text-xs border border-border/40 flex items-center gap-2">
            <span className="text-primary animate-pulse">_</span>
            <span className="text-muted-foreground truncate">{progressMsg || "Initializing analysis pipeline..."}</span>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Multi-layer verification takes 15–45 seconds depending on claim complexity.
        </p>
      </div>
    );
  }

  // ── Failed State ───────────────────────────────────────────────────────────
  if (isFailed) {
    return (
      <div className="container mx-auto px-4 py-24 text-center max-w-lg">
        <AlertCircle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Analysis Failed</h2>
        <p className="text-muted-foreground mb-6">Something went wrong during analysis. Please try submitting again.</p>
        <Button onClick={() => setLocation("/")} className="gap-2">
          <ChevronLeft className="w-4 h-4" /> Try again
        </Button>
      </div>
    );
  }

  // ── Completed State ────────────────────────────────────────────────────────
  const allRedFlags = check.claims?.flatMap((c) => {
    try { return JSON.parse(c.redFlags ?? "[]") as string[]; }
    catch { return []; }
  }) ?? [];
  const uniqueRedFlags = [...new Set(allRedFlags)];

  const manipulationList = check.manipulationTactics
    ? check.manipulationTactics.split(" | ").filter(Boolean)
    : [];

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-back-home"
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>
        <span className="text-xs text-muted-foreground font-mono uppercase tracking-wider">
          RECORD #{check.id.toString().padStart(6, "0")} • {new Date(check.createdAt).toLocaleString()}
        </span>
      </div>

      {/* ── Verdict Hero ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Main verdict card */}
        <div className="lg:col-span-2 bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <AccuracyGauge score={check.accuracyScore} size="lg" />
              <div>
                <VerdictBadge verdict={check.verdict} size="lg" />
                {check.shareableVerdict && (
                  <p className="text-sm text-muted-foreground mt-2 max-w-xs leading-snug">{check.shareableVerdict}</p>
                )}
              </div>
            </div>

            <blockquote className="text-base md:text-lg leading-relaxed text-foreground/85 border-l-4 border-primary/40 pl-5 italic line-clamp-6" data-testid="text-check-content">
              "{check.content}"
            </blockquote>
          </div>

          {/* Shareable verdict bar */}
          {check.shareableVerdict && (
            <div className="border-t border-border/40 px-6 md:px-8 py-3 bg-muted/20 flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground flex-1 truncate">{check.shareableVerdict}</p>
              <button
                onClick={handleCopyVerdict}
                className="flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors flex-shrink-0"
                data-testid="button-copy-verdict"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy & Share"}
              </button>
            </div>
          )}
        </div>

        {/* Sidebar metrics */}
        <div className="space-y-4">
          {/* Score breakdown */}
          <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <BarChart2 className="w-3.5 h-3.5" /> Scores
            </h3>
            {check.accuracyScore != null && (
              <ScoreBar score={check.accuracyScore} label="Accuracy" />
            )}
            {check.sourceTrustScore != null && (
              <ScoreBar score={check.sourceTrustScore} label="Source Trust" />
            )}
            {check.claims && check.claims.length > 0 && (() => {
              const avg = Math.round(
                check.claims.reduce((s, c) => s + (c.confidenceScore ?? 0), 0) / check.claims.length
              );
              return <ScoreBar score={avg} label="Avg Confidence" />;
            })()}
          </div>

          {/* Meta */}
          <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" /> Analysis Meta
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Claims found</span>
                <span className="font-bold">{check.claims?.length ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Language</span>
                <span className="font-medium capitalize">{check.language}</span>
              </div>
              {check.processingTimeMs != null && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> Time</span>
                  <span className="font-medium font-mono">{(check.processingTimeMs / 1000).toFixed(1)}s</span>
                </div>
              )}
              {uniqueRedFlags.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-orange-500" /> Red flags</span>
                  <span className="font-bold text-orange-600">{uniqueRedFlags.length}</span>
                </div>
              )}
            </div>
          </div>

          {/* Source URL if any */}
          {check.sourceUrl && (
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-3">
                <LinkIcon className="w-3.5 h-3.5" /> Original Source
              </h3>
              <a href={check.sourceUrl} target="_blank" rel="noreferrer"
                className="text-primary hover:underline flex items-center gap-1 text-sm truncate"
                data-testid="link-original-source">
                {check.sourceUrl} <ExternalLink className="w-3 h-3 flex-shrink-0" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* ── Summary ──────────────────────────────────────────────────── */}
      {check.summary && (
        <div className="bg-muted/30 rounded-xl p-6 border border-border/40 mb-6">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Final Verdict Summary
          </h3>
          <p className="leading-relaxed text-foreground/85" data-testid="text-summary">{check.summary}</p>
        </div>
      )}

      {/* ── Manipulation Tactics ──────────────────────────────────────── */}
      {manipulationList.length > 0 && (
        <div className="bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 rounded-xl p-6 mb-6">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-orange-800 dark:text-orange-400 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Manipulation Tactics Detected
          </h3>
          <div className="space-y-2">
            {manipulationList.map((tactic, i) => (
              <div key={i} className="flex items-start gap-2.5 text-sm">
                <span className="w-5 h-5 rounded-full bg-orange-200/60 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span className="text-orange-900/80 dark:text-orange-200/80 leading-relaxed">{tactic}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Claim Breakdown ───────────────────────────────────────────── */}
      {check.claims && check.claims.length > 0 && (
        <div>
          <h3 className="text-xl font-serif font-bold flex items-center gap-2 border-b border-border pb-4 mb-6">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            Claim-by-Claim Breakdown
            <span className="ml-auto text-sm font-sans font-normal text-muted-foreground">
              {check.claims.length} claim{check.claims.length !== 1 ? "s" : ""} analyzed
            </span>
          </h3>

          <div className="space-y-5">
            {check.claims.map((claim, idx) => {
              const parsedRedFlags: string[] = (() => { try { return JSON.parse(claim.redFlags ?? "[]"); } catch { return []; } })();
              const parsedSources: string[] = (() => { try { return JSON.parse(claim.sourceLinks ?? "[]"); } catch { return []; } })();
              const parsedSourcesChecked: string[] = (() => { try { return JSON.parse(claim.sourcesChecked ?? "[]"); } catch { return []; } })();

              return (
                <div
                  key={claim.id}
                  className="bg-card rounded-2xl border border-border/60 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                  data-testid={`card-claim-${claim.id}`}
                >
                  {/* Claim header */}
                  <div className="p-5 md:p-6 border-b border-border/40 bg-muted/20">
                    <div className="flex flex-wrap items-start gap-3 mb-3">
                      <span className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 border border-primary/20">
                        {idx + 1}
                      </span>
                      <div className="flex flex-wrap gap-2 items-center">
                        <ClaimTypeBadge type={claim.claimType} />
                        <VerdictBadge verdict={claim.verdict} size="sm" />
                        {claim.confidenceScore != null && (
                          <span className="text-[10px] font-mono text-muted-foreground border border-border/60 rounded px-1.5 py-0.5">
                            {claim.confidenceScore}% confidence
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-base font-medium text-foreground leading-snug ml-10" data-testid={`text-claim-${claim.id}`}>
                      {claim.claimText}
                    </p>
                  </div>

                  <div className="p-5 md:p-6 space-y-5">
                    {/* Explanation */}
                    {claim.explanation && (
                      <p className="text-sm text-muted-foreground leading-relaxed">{claim.explanation}</p>
                    )}

                    {/* Figures side-by-side */}
                    {(claim.claimedFigure || claim.verifiedFigure) && (
                      <div className="grid grid-cols-2 gap-4 bg-muted/40 rounded-xl p-4 border border-border/40">
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5 font-semibold">Claimed</div>
                          <div className="font-mono text-sm text-foreground/80 font-medium">{claim.claimedFigure || "—"}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5 font-semibold">Verified</div>
                          <div className="font-mono text-sm text-primary font-bold">{claim.verifiedFigure || "—"}</div>
                        </div>
                        {claim.deviationPct != null && claim.deviationPct > 0 && (
                          <div className="col-span-2 pt-2 border-t border-border/40 flex items-center gap-2">
                            <TrendingDown className={cn("w-3.5 h-3.5", claim.deviationPct > 50 ? "text-destructive" : claim.deviationPct > 20 ? "text-orange-500" : "text-amber-500")} />
                            <span className={cn("text-xs font-semibold", claim.deviationPct > 50 ? "text-destructive" : claim.deviationPct > 20 ? "text-orange-600" : "text-amber-600")}>
                              {claim.deviationPct.toFixed(1)}% deviation
                              {claim.deviationPct > 50 ? " — Fabricated Figure" : claim.deviationPct > 20 ? " — Significant Distortion" : " — Numerical Inaccuracy"}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Red flags */}
                    {parsedRedFlags.length > 0 && (
                      <div>
                        <div className="text-[10px] uppercase tracking-widest text-orange-700 dark:text-orange-400 font-semibold mb-2 flex items-center gap-1.5">
                          <AlertTriangle className="w-3 h-3" /> Red Flags
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {parsedRedFlags.map((flag, i) => (
                            <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/30 dark:text-orange-300 dark:border-orange-900/40">
                              {flag}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Sources checked + links */}
                    <div className="pt-3 border-t border-border/40 space-y-3">
                      {parsedSourcesChecked.length > 0 && (
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                            <Shield className="w-3 h-3" /> Sources Checked
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {parsedSourcesChecked.map((src, i) => (
                              <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-muted border border-border/60 text-muted-foreground font-medium">
                                {src}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {parsedSources.length > 0 && (
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                            <LinkIcon className="w-3 h-3" /> Supporting Sources
                            {claim.primarySourceTrustScore != null && (
                              <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                                Trust: {claim.primarySourceTrustScore}/100
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {parsedSources.map((link, i) => {
                              let hostname = link;
                              try { hostname = new URL(link).hostname; } catch { /* use raw */ }
                              return (
                                <a key={i} href={link} target="_blank" rel="noreferrer"
                                  className="text-sm text-primary hover:underline flex items-center gap-1.5 w-fit"
                                  data-testid={`link-source-${claim.id}-${i}`}>
                                  {hostname} <ExternalLink className="w-3 h-3" />
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Footer CTA ───────────────────────────────────────────────── */}
      <div className="mt-12 pt-8 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-4">
        <Button variant="outline" onClick={() => setLocation("/")} className="gap-2" data-testid="button-check-another">
          <Zap className="w-4 h-4" /> Check Another Claim
        </Button>
        <Button variant="outline" onClick={() => setLocation("/history")} className="gap-2" data-testid="button-view-archive">
          <FileText className="w-4 h-4" /> View Full Archive
        </Button>
      </div>
    </div>
  );
}
