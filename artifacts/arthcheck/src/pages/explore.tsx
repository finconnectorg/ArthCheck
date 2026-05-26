import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Search, TrendingUp, Tag, ChevronRight, ShieldCheck, AlertCircle, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const TOPICS = [
  { slug: "rbi-policy", label: "RBI Policy" },
  { slug: "india-gdp", label: "India GDP" },
  { slug: "covid-vaccines", label: "Covid Vaccines" },
  { slug: "election-2024", label: "Election 2024" },
  { slug: "cryptocurrency", label: "Cryptocurrency" },
  { slug: "inflation", label: "Inflation" },
  { slug: "employment", label: "Employment" },
  { slug: "health", label: "Health Claims" },
];

const VERDICT_FILTERS = [
  { value: "all", label: "All" },
  { value: "true", label: "True" },
  { value: "mostly_true", label: "Mostly True" },
  { value: "mixed", label: "Mixed" },
  { value: "mostly_false", label: "Mostly False" },
  { value: "false", label: "False" },
];

function verdictBadgeClass(v: string | null) {
  if (!v) return "bg-muted text-muted-foreground";
  const map: Record<string, string> = {
    true: "bg-emerald-100 text-emerald-800",
    mostly_true: "bg-green-100 text-green-800",
    mixed: "bg-amber-100 text-amber-800",
    mostly_false: "bg-orange-100 text-orange-800",
    false: "bg-red-100 text-red-800",
    unverifiable: "bg-muted text-muted-foreground",
  };
  return map[v] ?? "bg-muted text-muted-foreground";
}

function verdictLabel(v: string | null) {
  if (!v) return "Pending";
  const map: Record<string, string> = {
    true: "True", mostly_true: "Mostly True", mixed: "Mixed",
    mostly_false: "Mostly False", false: "False", unverifiable: "Unverifiable",
  };
  return map[v] ?? v;
}

function VerdictIcon({ v }: { v: string | null }) {
  if (v === "true" || v === "mostly_true") return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
  if (v === "false" || v === "mostly_false") return <AlertCircle className="w-4 h-4 text-red-600" />;
  return <Minus className="w-4 h-4 text-amber-600" />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ResultCard({ check }: { check: Record<string, any> }) {
  const [, navigate] = useLocation();
  return (
    <button
      type="button"
      onClick={() => navigate(`/check/${check.id}`)}
      className="w-full text-left bg-card border border-card-border rounded p-4 hover:shadow-md transition-shadow group"
    >
      <div className="flex items-start gap-3">
        <VerdictIcon v={check.verdict as string | null} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium line-clamp-2 group-hover:text-primary transition-colors">
            {String(check.content ?? "").slice(0, 160)}
          </p>
          <div className="flex items-center gap-2 mt-2">
            {check.verdict && (
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${verdictBadgeClass(check.verdict as string)}`}>
                {verdictLabel(check.verdict as string)}
              </span>
            )}
            {check.accuracyScore != null && (
              <span className="text-xs text-muted-foreground">{Number(check.accuracyScore)}% accuracy</span>
            )}
            <span className="text-xs text-muted-foreground ml-auto">
              {check.createdAt ? format(new Date(check.createdAt as string), "MMM d") : ""}
            </span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5" />
      </div>
    </button>
  );
}

export function Explore() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState("all");

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(query.trim());
  }, [query]);

  const searchEnabled = !!submittedQuery;
  const searchUrl = submittedQuery
    ? `${BASE}/api/explore/search?q=${encodeURIComponent(submittedQuery)}&verdict=${verdictFilter}&limit=20`
    : `${BASE}/api/explore/search?verdict=${verdictFilter}&limit=20`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: searchData, isLoading: searchLoading } = useQuery<{ results: Record<string, any>[]; total: number }>({
    queryKey: ["explore-search", submittedQuery, verdictFilter],
    queryFn: async () => {
      const res = await fetch(searchUrl);
      if (!res.ok) throw new Error("Search failed");
      return res.json();
    },
    enabled: searchEnabled,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: trending = [], isLoading: trendingLoading } = useQuery<Record<string, any>[]>({
    queryKey: ["explore-trending"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/explore/trending`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    refetchInterval: 15 * 60 * 1000,
  });

  return (
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      {/* Hero search */}
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-serif font-bold mb-2">Explore Fact-Checks</h1>
        <p className="text-muted-foreground mb-6">Search our archive of verified claims and debunked misinformation.</p>
        <form onSubmit={handleSearch} className="flex gap-2 max-w-2xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search claims, topics, verdicts..."
              className="pl-9"
            />
          </div>
          <Button type="submit" className="gap-2 shrink-0">
            Search
          </Button>
        </form>

        {/* Verdict filter */}
        {searchEnabled && (
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {VERDICT_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setVerdictFilter(f.value)}
                className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                  verdictFilter === f.value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Search results */}
      {searchEnabled && (
        <section className="mb-12">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Search className="w-5 h-5 text-primary" />
            {searchLoading ? "Searching..." : `${searchData?.total ?? 0} results for "${submittedQuery}"`}
          </h2>
          {searchLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-muted/40 rounded animate-pulse" />)}
            </div>
          ) : searchData?.results?.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No results found</p>
              <p className="text-sm mt-1">Try a different search term or remove verdict filters.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {searchData?.results?.map((check) => <ResultCard key={String(check.id)} check={check} />)}
            </div>
          )}
        </section>
      )}

      {/* Trending Now */}
      {!searchEnabled && (
        <>
          <section className="mb-10">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Trending Now
              <span className="text-xs text-muted-foreground font-normal ml-1">Last 24 hours</span>
            </h2>
            {trendingLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-20 bg-muted/40 rounded animate-pulse" />)}
              </div>
            ) : trending.length === 0 ? (
              <p className="text-muted-foreground text-sm">No recent fact-checks yet. Be the first to submit one!</p>
            ) : (
              <div className="space-y-3">
                {trending.map((check, i) => (
                  <div key={String(check.id)} className="flex items-start gap-3">
                    <span className="text-2xl font-black text-muted-foreground/30 w-8 text-center shrink-0 mt-2">
                      {i + 1}
                    </span>
                    <div className="flex-1">
                      <ResultCard check={check} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Topic chips */}
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Tag className="w-5 h-5 text-primary" />
              Browse by Topic
            </h2>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((topic) => (
                <button
                  key={topic.slug}
                  type="button"
                  onClick={() => {
                    setQuery(topic.label);
                    setSubmittedQuery(topic.label);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-border bg-card hover:bg-muted hover:border-primary/40 transition-colors text-sm font-medium"
                >
                  <Tag className="w-3.5 h-3.5 text-primary" />
                  {topic.label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
