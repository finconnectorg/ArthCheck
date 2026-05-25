import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateCheck, useGetCheckStats, useGetRecentVerdicts } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ShieldAlert, Search, Activity, FileText, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { VerdictBadge } from "@/components/VerdictBadge";

export function Home() {
  const [, setLocation] = useLocation();
  const [content, setContent] = useState("");
  
  const { data: stats } = useGetCheckStats();
  const { data: recentVerdicts } = useGetRecentVerdicts({ limit: 6 });
  const createCheck = useCreateCheck();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    createCheck.mutate(
      { data: { content } },
      {
        onSuccess: (check) => {
          setLocation(`/check/${check.id}`);
        },
      }
    );
  };

  return (
    <div className="flex flex-col w-full">
      {/* Hero Section */}
      <section className="bg-primary/5 py-24 border-b border-border/40">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Activity className="w-4 h-4" />
            Live Fact-Checking Engine
          </div>
          <h1 className="text-5xl md:text-6xl font-serif font-bold text-foreground mb-6 leading-tight tracking-tight">
            Verify the <span className="text-primary italic">Source</span>.
            <br />
            Demystify the <span className="text-primary italic">Noise</span>.
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
            Paste a suspicious forward, article, or claim below. ArthCheck cross-references trusted sources to provide a transparent verdict in seconds.
          </p>

          <form onSubmit={handleSubmit} className="relative max-w-3xl mx-auto shadow-2xl rounded-lg bg-card border border-border/50 p-2">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste text, article content, or a suspicious forward here..."
              className="min-h-[160px] text-lg border-0 focus-visible:ring-0 resize-none bg-transparent p-4"
              disabled={createCheck.isPending}
            />
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/40 p-2">
              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                Your submission helps improve our public database.
              </div>
              <Button 
                type="submit" 
                size="lg" 
                disabled={!content.trim() || createCheck.isPending}
                className="gap-2 px-8 font-semibold"
              >
                {createCheck.isPending ? "Initializing..." : "Check this"}
                <Search className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="flex flex-col items-center justify-center p-6 bg-card rounded-xl border border-border/40 shadow-sm">
              <span className="text-4xl font-bold text-foreground mb-2">{stats?.totalChecks || "..."}</span>
              <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5"><FileText className="w-4 h-4" /> Total Checks</span>
            </div>
            <div className="flex flex-col items-center justify-center p-6 bg-card rounded-xl border border-border/40 shadow-sm">
              <span className="text-4xl font-bold text-emerald-600 mb-2">{stats?.trueCount || "..."}</span>
              <span className="text-sm font-medium text-emerald-700/70 uppercase tracking-wider flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Verified True</span>
            </div>
            <div className="flex flex-col items-center justify-center p-6 bg-card rounded-xl border border-border/40 shadow-sm">
              <span className="text-4xl font-bold text-red-600 mb-2">{stats?.falseCount || "..."}</span>
              <span className="text-sm font-medium text-red-700/70 uppercase tracking-wider flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Debunked False</span>
            </div>
            <div className="flex flex-col items-center justify-center p-6 bg-card rounded-xl border border-border/40 shadow-sm">
              <span className="text-4xl font-bold text-primary mb-2">{stats?.checksToday || "..."}</span>
              <span className="text-sm font-medium text-primary/70 uppercase tracking-wider">Checked Today</span>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Verdicts */}
      <section className="py-20 bg-muted/20 border-t border-border/40">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-2xl font-serif font-bold text-foreground">Recent Verdicts</h2>
            <Button variant="ghost" className="gap-2 text-primary hover:text-primary/80" onClick={() => setLocation("/history")}>
              View all
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentVerdicts?.map((check) => (
              <Card key={check.id} className="cursor-pointer hover:border-primary/40 transition-colors bg-card hover-elevate shadow-sm" onClick={() => setLocation(`/check/${check.id}`)}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start mb-2">
                    <VerdictBadge verdict={check.verdict} />
                    <span className="text-xs text-muted-foreground font-mono">
                      {new Date(check.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <CardTitle className="text-base leading-snug line-clamp-3 font-medium">
                    {check.content}
                  </CardTitle>
                </CardHeader>
                {check.summary && (
                  <CardContent>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {check.summary}
                    </p>
                  </CardContent>
                )}
              </Card>
            ))}
            {!recentVerdicts && (
              Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="animate-pulse bg-muted/40 h-48 border-0 shadow-none" />
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
