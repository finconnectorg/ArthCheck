import { useState } from "react";
import { useLocation } from "wouter";
import { Show, useUser } from "@clerk/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Settings, ShieldCheck, AlertTriangle, CheckCircle2, XCircle,
  TrendingUp, Clock, Users, Activity, Eye, ChevronRight,
  Flag, BarChart3, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function verdictColor(v: string | null) {
  if (!v) return "bg-muted text-muted-foreground";
  if (v === "true" || v === "mostly_true") return "bg-emerald-100 text-emerald-800";
  if (v === "mixed") return "bg-amber-100 text-amber-800";
  if (v === "mostly_false" || v === "false") return "bg-red-100 text-red-800";
  return "bg-muted text-muted-foreground";
}

function verdictLabel(v: string | null) {
  const map: Record<string, string> = {
    true: "True", mostly_true: "Mostly True", mixed: "Mixed",
    mostly_false: "Mostly False", false: "False", unverifiable: "Unverifiable",
  };
  return v ? (map[v] ?? v) : "Pending";
}

interface AdminStats {
  total: number;
  completed: number;
  analyzing: number;
  failed: number;
  trueCount: number;
  falseCount: number;
  mixedCount: number;
  avgAccuracy: number | null;
  flaggedCount: number;
  checksToday: number;
  checksThisWeek: number;
}

function StatCard({ icon: Icon, label, value, sub, color = "text-primary" }: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-card border border-card-border rounded p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</span>
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function AdminContent() {
  const [, navigate] = useLocation();
  const [overrideId, setOverrideId] = useState<number | null>(null);
  const [overrideVerdict, setOverrideVerdict] = useState("true");
  const [overrideNote, setOverrideNote] = useState("");
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/admin/stats`, { credentials: "include" });
      if (!res.ok) throw new Error("Unauthorized");
      return res.json();
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: queue = [], isLoading: queueLoading, refetch: refetchQueue } = useQuery<Record<string, any>[]>({
    queryKey: ["admin-review-queue"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/admin/review-queue`, { credentials: "include" });
      if (!res.ok) throw new Error("Unauthorized");
      return res.json();
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: recent = [], isLoading: recentLoading } = useQuery<Record<string, any>[]>({
    queryKey: ["admin-recent"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/admin/recent-activity`, { credentials: "include" });
      if (!res.ok) throw new Error("Unauthorized");
      return res.json();
    },
  });

  const overrideMutation = useMutation({
    mutationFn: async ({ id, verdict, note }: { id: number; verdict: string; note?: string }) => {
      const res = await fetch(`${BASE}/api/admin/checks/${id}/verdict`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verdict, note }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-review-queue"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      setOverrideId(null);
      setOverrideNote("");
    },
  });

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif font-bold flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" /> Admin Panel
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Editorial and analytics dashboard</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => { refetchStats(); refetchQueue(); }}
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* Stats grid */}
      {statsLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-muted/40 rounded animate-pulse" />)}
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <StatCard icon={ShieldCheck} label="Total Checks" value={stats.total} sub={`${stats.checksToday} today`} />
            <StatCard icon={CheckCircle2} label="Completed" value={stats.completed} color="text-emerald-600" />
            <StatCard icon={Activity} label="Analyzing" value={stats.analyzing} color="text-amber-600" sub={`${stats.failed} failed`} />
            <StatCard icon={Flag} label="Flagged" value={stats.flaggedCount} color="text-red-600" sub="Need review" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            <StatCard icon={TrendingUp} label="This Week" value={stats.checksThisWeek} sub="fact-checks" />
            <StatCard icon={BarChart3} label="Avg Accuracy" value={stats.avgAccuracy != null ? `${stats.avgAccuracy}%` : "—"} color="text-primary" />
            <StatCard icon={CheckCircle2} label="True / Mostly True" value={stats.trueCount} color="text-emerald-600" />
            <StatCard icon={XCircle} label="False / Mostly False" value={stats.falseCount} color="text-red-600" />
          </div>
        </>
      ) : null}

      {/* Review Queue */}
      <section className="mb-10">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Flag className="w-5 h-5 text-red-600" />
          Review Queue
          {queue.length > 0 && (
            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">{queue.length}</span>
          )}
        </h2>
        {queueLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <div key={i} className="h-24 bg-muted/40 rounded animate-pulse" />)}
          </div>
        ) : queue.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border border-dashed border-border rounded">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="font-medium">Queue clear</p>
            <p className="text-sm">All checks reviewed.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {queue.map((check) => (
              <div key={String(check.id)} className="bg-card border border-card-border rounded p-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${verdictColor(check.verdict as string)}`}>
                        AI: {verdictLabel(check.verdict as string)}
                      </span>
                      {check.flaggedForReview && (
                        <span className="text-[11px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                          <Flag className="w-3 h-3" /> User-flagged
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground ml-auto">
                        #{String(check.id)} · {check.createdAt ? format(new Date(check.createdAt as string), "MMM d") : ""}
                      </span>
                    </div>
                    <p className="text-sm line-clamp-2">{String(check.content ?? "").slice(0, 200)}</p>
                    {check.summary && (
                      <p className="text-xs text-muted-foreground mt-1 italic line-clamp-1">AI: {String(check.summary)}</p>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => navigate(`/check/${check.id}`)}>
                      <Eye className="w-3 h-3" /> View
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs gap-1"
                      variant={overrideId === Number(check.id) ? "secondary" : "default"}
                      onClick={() => setOverrideId(overrideId === Number(check.id) ? null : Number(check.id))}
                    >
                      Override
                    </Button>
                  </div>
                </div>

                {overrideId === Number(check.id) && (
                  <div className="mt-3 pt-3 border-t border-border flex flex-col sm:flex-row gap-2">
                    <select
                      className="text-sm border border-border rounded px-2 py-1.5 bg-background flex-1"
                      value={overrideVerdict}
                      onChange={(e) => setOverrideVerdict(e.target.value)}
                    >
                      {["true", "mostly_true", "mixed", "mostly_false", "false", "unverifiable"].map((v) => (
                        <option key={v} value={v}>{verdictLabel(v)}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="text-sm border border-border rounded px-2 py-1.5 bg-background flex-1"
                      placeholder="Optional editor note..."
                      value={overrideNote}
                      onChange={(e) => setOverrideNote(e.target.value)}
                    />
                    <Button
                      size="sm"
                      className="shrink-0"
                      disabled={overrideMutation.isPending}
                      onClick={() => overrideMutation.mutate({ id: Number(check.id), verdict: overrideVerdict, note: overrideNote || undefined })}
                    >
                      {overrideMutation.isPending ? "Saving..." : "Confirm Override"}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity */}
      <section>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-muted-foreground" /> Recent Activity
        </h2>
        {recentLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => <div key={i} className="h-14 bg-muted/40 rounded animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((check) => (
              <button
                key={String(check.id)}
                type="button"
                onClick={() => navigate(`/check/${check.id}`)}
                className="w-full text-left bg-card border border-card-border rounded px-4 py-3 flex items-center gap-3 hover:shadow-sm transition-shadow group"
              >
                <span className="text-xs text-muted-foreground shrink-0 w-16">#{String(check.id)}</span>
                <span className="text-sm line-clamp-1 flex-1">{String(check.content ?? "").slice(0, 120)}</span>
                {check.verdict && (
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${verdictColor(check.verdict as string)}`}>
                    {verdictLabel(check.verdict as string)}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminPanel() {
  const [, navigate] = useLocation();
  return (
    <>
      <Show when="signed-in">
        <AdminContent />
      </Show>
      <Show when="signed-out">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
          <Settings className="w-12 h-12 text-muted-foreground opacity-40" />
          <h2 className="text-xl font-serif font-bold">Admin access required</h2>
          <p className="text-sm text-muted-foreground max-w-sm">Sign in to access the admin panel.</p>
          <Button onClick={() => navigate("/sign-in")} className="gap-2 mt-2">
            Sign in <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </Show>
    </>
  );
}
