import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import {
  useCreateCheck,
  useGetCheckStats,
  useGetRecentVerdicts,
  getGetRecentVerdictsQueryKey,
  getGetCheckStatsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Search,
  ArrowRight,
  Shield,
  Zap,
  CheckCircle2,
  Clock,
  Globe,
  TrendingUp,
  Microscope,
  Scale,
  Building2,
  Smartphone,
  Vote,
  Link as LinkIcon,
  ChevronRight,
  Lock,
  BadgeCheck,
  Timer,
  Users,
} from "lucide-react";
import { VerdictBadge } from "@/components/VerdictBadge";
import { AccuracyGauge } from "@/components/AccuracyGauge";

const PLACEHOLDERS = [
  "Paste a WhatsApp forward...",
  "Paste a Telegram message...",
  "Paste a news headline or article...",
  "Paste an economic claim or statistic...",
  "Paste a viral social media post...",
];

const CATEGORIES = [
  { icon: Building2, label: "Government / Policy" },
  { icon: TrendingUp, label: "Financial / Economic" },
  { icon: Microscope, label: "Science / Health" },
  { icon: Scale, label: "Legal / Constitutional" },
  { icon: Globe, label: "International Affairs" },
  { icon: Smartphone, label: "Viral Forward" },
  { icon: Vote, label: "Election / Political" },
];

const TRUST_SOURCES = [
  "PIB India", "Reserve Bank of India", "WHO", "World Bank",
  "Ministry of Finance", "SEBI", "Reuters", "AP Fact Check",
  "Bloomberg", "FRED", "MCA21", "Press Trust of India",
  "Lok Sabha Secretariat", "MOSPI", "Election Commission",
];

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: Smartphone,
    title: "Paste",
    desc: "Copy any suspicious message, news headline, or article and paste it here. Supports all languages.",
  },
  {
    step: "02",
    icon: Search,
    title: "Analyze",
    desc: "Our AI cross-references 100+ trusted global and Indian official sources in real time — government portals, financial data, scientific databases.",
  },
  {
    step: "03",
    icon: BadgeCheck,
    title: "Know",
    desc: "Get a full accuracy report with red flags highlighted, real figures vs. claimed figures, and shareable results.",
  },
];

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return "Just now";
}

function StatsTicker({ stats }: { stats: { totalChecks?: number; avgAccuracyScore?: number | null; completedChecks?: number } | undefined }) {
  const items = [
    `${stats?.totalChecks?.toLocaleString() ?? "..."} claims verified`,
    `${stats?.avgAccuracyScore ? Math.round(Number(stats.avgAccuracyScore)) + "% average accuracy detection rate" : "AI-powered analysis"}`,
    "3,200+ trusted sources indexed",
    "100% free, no login required",
  ];

  return (
    <div className="bg-primary text-primary-foreground py-2.5 overflow-hidden border-b border-primary/80">
      <div className="flex animate-[marquee_30s_linear_infinite] whitespace-nowrap">
        {[...items, ...items].map((item, i) => (
          <span key={i} className="inline-flex items-center gap-6 mx-8 text-sm font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground/60 inline-block" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Home() {
  const [, setLocation] = useLocation();
  const [content, setContent] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const maxChars = 5000;

  const { data: stats } = useGetCheckStats({
    query: { queryKey: getGetCheckStatsQueryKey(), refetchInterval: 30000 },
  });
  const { data: recentVerdicts } = useGetRecentVerdicts(
    { limit: 5 },
    { query: { queryKey: getGetRecentVerdictsQueryKey({ limit: 5 }) } }
  );
  const createCheck = useCreateCheck();

  useEffect(() => {
    const t = setInterval(() => setPlaceholderIdx((i) => (i + 1) % PLACEHOLDERS.length), 3000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!content.trim()) { setDetectedLang(null); return; }
    const hasDevanagari = /[\u0900-\u097F]/.test(content);
    const hasArabic = /[\u0600-\u06FF]/.test(content);
    const hasTamil = /[\u0B80-\u0BFF]/.test(content);
    if (hasDevanagari) setDetectedLang("Hindi");
    else if (hasArabic) setDetectedLang("Arabic");
    else if (hasTamil) setDetectedLang("Tamil");
    else setDetectedLang("English");
  }, [content]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    createCheck.mutate(
      { data: { content, sourceUrl: sourceUrl || undefined } },
      { onSuccess: (check) => setLocation(`/check/${check.id}`) }
    );
  };

  const charsLeft = maxChars - content.length;
  const charsPercent = (content.length / maxChars) * 100;

  return (
    <div className="flex flex-col w-full">
      <StatsTicker stats={stats} />

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <section className="relative bg-gradient-to-b from-primary/[0.06] to-background pt-16 pb-20 border-b border-border/40">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-8 border border-primary/20 uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Live AI Fact-Checking Engine
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif font-bold text-foreground mb-5 leading-[1.1] tracking-tight">
            Is That News Real?
            <br />
            <span className="text-primary">Find Out in Seconds.</span>
          </h1>

          <p className="text-base md:text-lg text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            Paste any message, news, or claim. We verify it against official government, financial,
            and scientific sources — instantly and free.
          </p>

          {/* Mega Input Box */}
          <form onSubmit={handleSubmit} data-testid="form-submit-check">
            <div className="relative max-w-3xl mx-auto shadow-2xl rounded-xl bg-card border-2 border-border hover:border-primary/40 focus-within:border-primary transition-colors">
              {/* Category chips inside box */}
              <div className="flex flex-wrap gap-1.5 px-4 pt-3 pb-1">
                {CATEGORIES.map(({ icon: Icon, label }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSelectedCategory(selectedCategory === label ? null : label)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                      selectedCategory === label
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/60 text-muted-foreground border-border/60 hover:border-primary/40 hover:text-foreground"
                    }`}
                    data-testid={`chip-category-${label.toLowerCase().replace(/\s|\/|\./g, "-")}`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
              </div>

              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, maxChars))}
                placeholder={PLACEHOLDERS[placeholderIdx]}
                className="min-h-[200px] md:min-h-[260px] text-base border-0 focus-visible:ring-0 resize-none bg-transparent px-4 py-3 transition-all"
                disabled={createCheck.isPending}
                data-testid="textarea-content"
              />

              {/* Bottom bar */}
              <div className="px-4 pb-3 space-y-2.5">
                {/* URL field */}
                <div className="flex items-center gap-2 border border-border/60 rounded-lg px-3 py-1.5 bg-muted/30">
                  <LinkIcon className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="Or paste a URL to verify (optional)"
                    className="flex-1 bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground"
                    disabled={createCheck.isPending}
                    data-testid="input-source-url"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {detectedLang && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                        <Globe className="w-3 h-3" />
                        {detectedLang} detected
                      </span>
                    )}
                    <span className={`text-[11px] font-mono ${charsLeft < 500 ? "text-destructive" : "text-muted-foreground"}`}>
                      {content.length > 0 ? `${charsLeft.toLocaleString()} chars left` : `Max ${maxChars.toLocaleString()} chars`}
                    </span>
                    {content.length > 0 && (
                      <div className="w-16 h-1 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${charsPercent > 90 ? "bg-destructive" : "bg-primary"}`}
                          style={{ width: `${charsPercent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={!content.trim() || createCheck.isPending}
                    className="gap-2 px-8 font-bold rounded-lg text-base"
                    data-testid="button-verify-now"
                  >
                    {createCheck.isPending ? "Initializing..." : "Verify Now"}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </form>

          {/* Trust signals */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-emerald-600" /> No login needed</span>
            <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-emerald-600" /> Free forever</span>
            <span className="flex items-center gap-1.5"><Timer className="w-3.5 h-3.5 text-emerald-600" /> Results in under 15 seconds</span>
            <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-emerald-600" /> Trusted by researchers & journalists</span>
          </div>
        </div>
      </section>

      {/* ── TRUST BAND (scrolling source logos) ──────────────────── */}
      <section className="py-6 border-b border-border/40 bg-muted/20 overflow-hidden">
        <p className="text-center text-[11px] uppercase tracking-widest text-muted-foreground mb-4 font-semibold">
          Cross-referenced against
        </p>
        <div className="flex animate-[marquee_25s_linear_infinite] whitespace-nowrap">
          {[...TRUST_SOURCES, ...TRUST_SOURCES].map((src, i) => (
            <span key={i} className="inline-flex items-center gap-4 mx-6">
              <span className="text-sm font-semibold text-muted-foreground/70 hover:text-foreground transition-colors whitespace-nowrap">
                {src}
              </span>
              <span className="w-1 h-1 rounded-full bg-border" />
            </span>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────── */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-serif font-bold text-foreground mb-3">How It Works</h2>
            <p className="text-muted-foreground">From paste to verdict in three steps.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* connector line on desktop */}
            <div className="hidden md:block absolute top-8 left-[calc(16.667%+2rem)] right-[calc(16.667%+2rem)] h-px bg-gradient-to-r from-transparent via-border to-transparent" />
            {HOW_IT_WORKS.map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="flex flex-col items-center text-center px-4">
                <div className="relative mb-5">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <Icon className="w-7 h-7 text-primary" />
                  </div>
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {step}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── RECENT VERDICTS ───────────────────────────────────────── */}
      <section className="py-20 bg-muted/20 border-t border-border/40">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-2xl font-serif font-bold text-foreground">Recent Verdicts</h2>
              <p className="text-sm text-muted-foreground mt-1">Latest public fact-checks — anonymous, transparent.</p>
            </div>
            <Button
              variant="ghost"
              className="gap-1.5 text-primary hover:text-primary/80 text-sm"
              onClick={() => setLocation("/history")}
              data-testid="button-view-all-history"
            >
              View all <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="space-y-3">
            {recentVerdicts?.map((check) => (
              <div
                key={check.id}
                className="flex items-center gap-4 p-4 bg-card rounded-lg border border-border/60 hover:border-primary/30 hover:shadow-md transition-all cursor-pointer group"
                onClick={() => setLocation(`/check/${check.id}`)}
                data-testid={`card-verdict-${check.id}`}
              >
                <div className="flex-shrink-0">
                  <AccuracyGauge score={check.accuracyScore} size="sm" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <VerdictBadge verdict={check.verdict} size="sm" />
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {timeAgo(check.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground font-medium line-clamp-2 leading-snug">
                    {check.content}
                  </p>
                  {check.summary && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{check.summary}</p>
                  )}
                </div>
                <div className="flex-shrink-0 flex items-center gap-1 text-xs text-primary font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  View Report <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}

            {!recentVerdicts &&
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-20 rounded-lg bg-muted/50 animate-pulse" />
              ))}

            {recentVerdicts?.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No fact-checks yet.</p>
                <p className="text-sm">Be the first to submit a claim above.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── FEATURED FACT-CHECKS ──────────────────────────────────── */}
      {recentVerdicts && recentVerdicts.length >= 3 && (
        <section className="py-20 bg-background border-t border-border/40">
          <div className="container mx-auto px-4 max-w-5xl">
            <div className="mb-10">
              <h2 className="text-2xl font-serif font-bold text-foreground mb-1">Featured Fact-Checks</h2>
              <p className="text-sm text-muted-foreground">Highlighted analyses with significant public interest.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recentVerdicts.slice(0, 3).map((check) => (
                <div
                  key={check.id}
                  className="flex flex-col p-5 bg-card border border-border/60 rounded-xl hover:border-primary/40 hover:shadow-lg transition-all cursor-pointer group"
                  onClick={() => setLocation(`/check/${check.id}`)}
                  data-testid={`card-featured-${check.id}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <VerdictBadge verdict={check.verdict} size="sm" />
                    <AccuracyGauge score={check.accuracyScore} size="sm" />
                  </div>
                  <p className="text-sm font-semibold text-foreground line-clamp-3 leading-snug mb-3 flex-1">
                    {check.content}
                  </p>
                  {check.manipulationTactics && (
                    <div className="mt-auto pt-3 border-t border-border/40">
                      <p className="text-[11px] text-destructive font-medium uppercase tracking-wider mb-1">Red Flag</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">{check.manipulationTactics}</p>
                    </div>
                  )}
                  <div className="mt-3 flex items-center gap-1 text-xs text-primary font-medium group-hover:gap-2 transition-all">
                    Full Report <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
