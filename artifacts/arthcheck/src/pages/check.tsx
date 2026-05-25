import { useEffect, useState, useRef } from "react";
import { useParams } from "wouter";
import { useGetCheck, getGetCheckQueryKey } from "@workspace/api-client-react";
import { VerdictBadge } from "@/components/VerdictBadge";
import { AccuracyGauge } from "@/components/AccuracyGauge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertCircle, Link as LinkIcon, ExternalLink, ShieldAlert, CheckCircle2, AlertTriangle, FileText } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function CheckResult() {
  const { id } = useParams();
  const checkId = Number(id);
  const queryClient = useQueryClient();
  
  const [analysisStatus, setAnalysisStatus] = useState<string>("");
  const isAnalyzing = useRef(false);

  const { data: check, isLoading, error } = useGetCheck(checkId, {
    query: { 
      enabled: !!checkId, 
      queryKey: getGetCheckQueryKey(checkId),
      refetchInterval: (data) => data?.status === 'analyzing' ? 3000 : false
    }
  });

  // Start analysis if status is pending
  useEffect(() => {
    if (!check) return;
    
    if (check.status === 'pending' || check.status === 'analyzing') {
      if (!isAnalyzing.current) {
        isAnalyzing.current = true;
        // Trigger the SSE stream
        fetch(`/api/checks/${checkId}/analyze`, { method: 'POST' })
          .then(async response => {
            const reader = response.body?.getReader();
            if (!reader) return;
            const decoder = new TextDecoder();
            
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              const chunk = decoder.decode(value);
              const lines = chunk.split('\n');
              
              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  try {
                    const data = JSON.parse(line.slice(6));
                    if (data.progress) setAnalysisStatus(data.progress);
                    if (data.done) {
                      queryClient.invalidateQueries({ queryKey: getGetCheckQueryKey(checkId) });
                    }
                  } catch (e) {
                    // Ignore parse errors from partial chunks
                  }
                }
              }
            }
          })
          .catch(console.error)
          .finally(() => {
            isAnalyzing.current = false;
          });
      }
    }
  }, [check, checkId, queryClient]);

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
      <div className="container mx-auto px-4 py-24 text-center">
        <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Analysis Not Found</h2>
        <p className="text-muted-foreground">This fact-check record could not be found or an error occurred.</p>
      </div>
    );
  }

  const isComplete = check.status === 'completed';

  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <div className="mb-8">
        <div className="text-sm text-muted-foreground font-mono mb-4">
          RECORD #{check.id.toString().padStart(6, '0')} • {new Date(check.createdAt).toLocaleString()}
        </div>
        
        {!isComplete ? (
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-8 mb-10 shadow-sm flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6 relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary/30 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
              <ShieldAlert className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-2xl font-serif font-bold mb-2">Analysis in Progress</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Our engines are cross-referencing this claim against trusted sources, analyzing manipulation tactics, and breaking down facts.
            </p>
            <div className="w-full max-w-md bg-muted/50 rounded-lg p-4 font-mono text-sm border border-border">
              <span className="text-primary mr-2">_</span>
              <span className="animate-pulse">{analysisStatus || "Initializing sequence..."}</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            <div className="md:col-span-2 space-y-6">
              <div className="bg-card rounded-xl p-8 border border-border shadow-sm">
                <div className="flex items-center gap-4 mb-6">
                  <VerdictBadge verdict={check.verdict} size="lg" />
                  <AccuracyGauge score={check.accuracyScore} />
                </div>
                <h1 className="text-2xl font-medium leading-relaxed border-l-4 border-primary/40 pl-6 py-2 italic text-foreground/90">
                  "{check.content}"
                </h1>
              </div>

              {check.summary && (
                <div className="bg-muted/30 rounded-xl p-6 border border-border/40">
                  <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Final Verdict Summary
                  </h3>
                  <p className="leading-relaxed text-foreground/80">{check.summary}</p>
                </div>
              )}
            </div>

            <div className="space-y-6">
              {check.manipulationTactics && (
                <Card className="bg-orange-50/50 dark:bg-orange-950/20 border-orange-200/50 dark:border-orange-900/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm uppercase tracking-wider text-orange-800 dark:text-orange-400 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" /> Tactics Detected
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {check.manipulationTactics.split(',').map((tactic, i) => (
                        <Badge key={i} variant="outline" className="bg-orange-100/50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800">
                          {tactic.trim()}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {check.sourceUrl && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                      <LinkIcon className="w-4 h-4" /> Original Source
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <a href={check.sourceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1 text-sm truncate">
                      {check.sourceUrl}
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    </a>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {check.claims && check.claims.length > 0 && (
          <div className="space-y-6">
            <h3 className="text-xl font-serif font-bold flex items-center gap-2 border-b border-border pb-4">
              <CheckCircle2 className="w-5 h-5 text-primary" /> Claim Breakdown
            </h3>
            <div className="grid gap-6">
              {check.claims.map((claim) => (
                <Card key={claim.id} className="overflow-hidden border-border/60">
                  <div className="p-6 md:p-8">
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-4">
                      <h4 className="text-lg font-medium text-foreground flex-1">
                        {claim.claimText}
                      </h4>
                      <VerdictBadge verdict={claim.verdict} />
                    </div>
                    
                    {claim.explanation && (
                      <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                        {claim.explanation}
                      </p>
                    )}

                    {(claim.claimedFigure || claim.verifiedFigure) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/40 rounded-lg p-4 mb-6 border border-border/40">
                        <div>
                          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1 font-semibold">Claimed Figure</div>
                          <div className="font-mono text-foreground/80">{claim.claimedFigure || "—"}</div>
                        </div>
                        <div>
                          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1 font-semibold">Verified Figure</div>
                          <div className="font-mono text-primary font-medium">{claim.verifiedFigure || "—"}</div>
                        </div>
                      </div>
                    )}

                    {claim.sourceLinks && (
                      <div className="pt-4 border-t border-border/40">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                          <LinkIcon className="w-3 h-3" /> Supporting Sources
                        </div>
                        <div className="flex flex-col gap-2">
                          {(() => {
                            try {
                              const links = JSON.parse(claim.sourceLinks);
                              return links.map((link: string, i: number) => (
                                <a key={i} href={link} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1.5 w-fit">
                                  {new URL(link).hostname}
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ));
                            } catch {
                              return null;
                            }
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
