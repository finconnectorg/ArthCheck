import { useState } from "react";
import { useLocation } from "wouter";
import { Show, useUser, useClerk } from "@clerk/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  LayoutDashboard, BookmarkIcon, Bell, Download, Trash2, Plus,
  RefreshCw, ChevronRight, ShieldCheck, AlertTriangle, Eye,
  CheckCircle2, XCircle, Minus, HelpCircle, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function verdictColor(v: string | null) {
  if (!v) return "bg-muted text-muted-foreground";
  if (v === "true") return "bg-emerald-100 text-emerald-800";
  if (v === "mostly_true") return "bg-green-100 text-green-800";
  if (v === "mixed") return "bg-amber-100 text-amber-800";
  if (v === "mostly_false") return "bg-orange-100 text-orange-800";
  if (v === "false") return "bg-red-100 text-red-800";
  return "bg-muted text-muted-foreground";
}

function verdictLabel(v: string | null) {
  if (!v) return "Pending";
  return { true: "True", mostly_true: "Mostly True", mixed: "Mixed", mostly_false: "Mostly False", false: "False", unverifiable: "Unverifiable" }[v] ?? v;
}

function useApiFetch<T>(url: string, enabled = true) {
  return useQuery<T>({
    queryKey: [url],
    queryFn: async () => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      return res.json();
    },
    enabled,
  });
}

function CheckCard({ check, onBookmark, onFlag }: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  check: Record<string, any>;
  onBookmark?: () => void;
  onFlag?: () => void;
}) {
  const [, navigate] = useLocation();
  return (
    <div className="bg-card border border-card-border rounded p-4 flex flex-col gap-2 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium line-clamp-2 flex-1">{String(check.content ?? "").slice(0, 120)}</p>
        {check.verdict && (
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${verdictColor(check.verdict as string)}`}>
            {verdictLabel(check.verdict as string)}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>{check.createdAt ? format(new Date(check.createdAt as string), "MMM d, yyyy") : ""}</span>
        {check.accuracyScore != null && (
          <span className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            {Number(check.accuracyScore)}% accuracy
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-1">
        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => navigate(`/check/${check.id}`)}>
          <Eye className="w-3 h-3" /> View
        </Button>
        {onBookmark && (
          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={onBookmark}>
            <BookmarkIcon className="w-3 h-3" /> Save
          </Button>
        )}
        {onFlag && (
          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-orange-600 hover:text-orange-700" onClick={onFlag}>
            <AlertTriangle className="w-3 h-3" /> Flag
          </Button>
        )}
      </div>
    </div>
  );
}

function DashboardContent() {
  const { user } = useUser();
  const [newKeyword, setNewKeyword] = useState("");
  const [verdictFilter, setVerdictFilter] = useState("all");
  const qc = useQueryClient();

  const { data: profile } = useApiFetch<{ checksCount: number; bookmarksCount: number; watchlistCount: number }>(`${BASE}/api/users/me`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: myChecks = [], isLoading: checksLoading } = useApiFetch<Record<string, any>[]>(
    verdictFilter === "all"
      ? `${BASE}/api/users/me/checks`
      : `${BASE}/api/users/me/checks?verdict=${verdictFilter}`,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: bookmarks = [], isLoading: bookmarksLoading } = useApiFetch<Record<string, any>[]>(`${BASE}/api/users/me/bookmarks`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: watchlist = [], isLoading: watchlistLoading } = useApiFetch<Record<string, any>[]>(`${BASE}/api/users/me/watchlist`);

  const addWatchlistMutation = useMutation({
    mutationFn: async (keyword: string) => {
      const res = await fetch(`${BASE}/api/users/me/watchlist`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`${BASE}/api/users/me/watchlist`] });
      setNewKeyword("");
    },
  });

  const removeWatchlistMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`${BASE}/api/users/me/watchlist/${id}`, { method: "DELETE", credentials: "include" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [`${BASE}/api/users/me/watchlist`] }),
  });

  const removeBookmarkMutation = useMutation({
    mutationFn: async (factCheckId: number) => {
      await fetch(`${BASE}/api/users/me/bookmarks/${factCheckId}`, { method: "DELETE", credentials: "include" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [`${BASE}/api/users/me/bookmarks`] }),
  });

  const flagCheckMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`${BASE}/api/users/me/checks/${id}/flag`, { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [`${BASE}/api/users/me/checks`] }),
  });

  const handleExportCSV = () => {
    if (!myChecks.length) return;
    const headers = ["ID", "Date", "Verdict", "Accuracy", "Content"];
    const rows = myChecks.map((c) => [
      c.id,
      c.createdAt ? format(new Date(c.createdAt as string), "yyyy-MM-dd") : "",
      c.verdict ?? "",
      c.accuracyScore ?? "",
      `"${String(c.content ?? "").replace(/"/g, '""').slice(0, 200)}"`,
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "arthcheck-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayName = user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] ?? "there";

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      {/* Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold">Hi, {displayName} 👋</h1>
          <p className="text-sm text-muted-foreground mt-1">Your personal fact-checking dashboard</p>
        </div>
        <Button onClick={handleExportCSV} variant="outline" size="sm" className="gap-2 self-start sm:self-auto">
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Checks Run", value: profile?.checksCount ?? 0, icon: ShieldCheck, color: "text-primary" },
          { label: "Bookmarks", value: profile?.bookmarksCount ?? 0, icon: BookmarkIcon, color: "text-amber-600" },
          { label: "Watchlist Items", value: profile?.watchlistCount ?? 0, icon: Bell, color: "text-emerald-600" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-card-border rounded p-4 text-center">
            <Icon className={`w-5 h-5 mx-auto mb-1 ${color}`} />
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="checks">
        <TabsList className="mb-6">
          <TabsTrigger value="checks">
            <ShieldCheck className="w-4 h-4 mr-1.5" /> My Checks
          </TabsTrigger>
          <TabsTrigger value="bookmarks">
            <BookmarkIcon className="w-4 h-4 mr-1.5" /> Bookmarks
          </TabsTrigger>
          <TabsTrigger value="watchlist">
            <Bell className="w-4 h-4 mr-1.5" /> Watchlist
          </TabsTrigger>
        </TabsList>

        {/* My Checks tab */}
        <TabsContent value="checks">
          <div className="flex items-center gap-3 mb-4">
            <select
              className="text-sm border border-border rounded px-2 py-1.5 bg-background"
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
            >
              <option value="all">All verdicts</option>
              <option value="true">True</option>
              <option value="mostly_true">Mostly True</option>
              <option value="mixed">Mixed</option>
              <option value="mostly_false">Mostly False</option>
              <option value="false">False</option>
            </select>
          </div>
          {checksLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : myChecks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ShieldCheck className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No fact-checks yet</p>
              <p className="text-sm mt-1">Paste a suspicious claim on the homepage to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myChecks.map((check) => (
                <CheckCard
                  key={String(check.id)}
                  check={check}
                  onFlag={() => flagCheckMutation.mutate(Number(check.id))}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Bookmarks tab */}
        <TabsContent value="bookmarks">
          {bookmarksLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : bookmarks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BookmarkIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No bookmarks yet</p>
              <p className="text-sm mt-1">Bookmark any fact-check report to save it here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookmarks.map((check) => (
                <div key={String(check.id)} className="relative">
                  <CheckCard check={check} />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-3 right-3 h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => removeBookmarkMutation.mutate(Number(check.id))}
                    title="Remove bookmark"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Watchlist tab */}
        <TabsContent value="watchlist">
          <div className="mb-6">
            <p className="text-sm text-muted-foreground mb-3">
              Get alerts when new misinformation is detected on topics you care about.
            </p>
            <div className="flex gap-2">
              <Input
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="e.g. RBI policy, vaccine, election 2024..."
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newKeyword.trim()) {
                    addWatchlistMutation.mutate(newKeyword.trim());
                  }
                }}
              />
              <Button
                onClick={() => { if (newKeyword.trim()) addWatchlistMutation.mutate(newKeyword.trim()); }}
                disabled={!newKeyword.trim() || addWatchlistMutation.isPending}
                className="gap-1.5"
              >
                <Plus className="w-4 h-4" /> Track
              </Button>
            </div>
            {addWatchlistMutation.isError && (
              <p className="text-xs text-destructive mt-1">{addWatchlistMutation.error?.message}</p>
            )}
          </div>

          {watchlistLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : watchlist.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No watchlist items</p>
              <p className="text-sm mt-1">Add keywords above to track topics.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {watchlist.map((item) => (
                <div key={String(item.id)} className="flex items-center justify-between bg-card border border-card-border rounded px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Bell className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">{String(item.keyword)}</span>
                    {item.active && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full font-medium">Active</span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                    onClick={() => removeWatchlistMutation.mutate(Number(item.id))}
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function Dashboard() {
  const [, navigate] = useLocation();
  return (
    <>
      <Show when="signed-in">
        <DashboardContent />
      </Show>
      <Show when="signed-out">
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
          <LayoutDashboard className="w-12 h-12 text-muted-foreground opacity-40" />
          <h2 className="text-xl font-serif font-bold">Sign in to access your dashboard</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            Track your fact-checking history, bookmark reports, and set up watchlist alerts.
          </p>
          <Button onClick={() => navigate("/sign-in")} className="gap-2 mt-2">
            Sign in to ArthCheck
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </Show>
    </>
  );
}
