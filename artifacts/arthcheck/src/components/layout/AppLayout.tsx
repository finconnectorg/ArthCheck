import { useState } from "react";
import { Link } from "wouter";
import { ShieldCheck, History as HistoryIcon, Info, Twitter, Github, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <div className="min-h-[100dvh] flex flex-col selection:bg-primary/20 selection:text-primary">
      {/* ── HEADER ──────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group" data-testid="link-home-logo">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-sm transition-transform group-hover:scale-105">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="font-serif font-bold text-xl tracking-tight">ArthCheck</span>
          </Link>

          <nav className="flex items-center gap-5">
            <Link
              href="/history"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors"
              data-testid="link-nav-history"
            >
              <HistoryIcon className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
            </Link>
            <Link
              href="/about"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors"
              data-testid="link-nav-methodology"
            >
              <Info className="w-4 h-4" />
              <span className="hidden sm:inline">Methodology</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* ── MAIN ────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col">
        {children}
      </main>

      {/* ── FOOTER ──────────────────────────────────────────────── */}
      <footer className="border-t border-border/40 bg-foreground text-background mt-auto">
        <div className="container mx-auto px-4 py-14 max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-12">
            {/* Brand column */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="bg-primary text-primary-foreground p-1.5 rounded-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="font-serif font-bold text-xl">ArthCheck</span>
              </div>
              <p className="text-sm text-background/60 leading-relaxed mb-5">
                Built for truth. Powered by verified data. ArthCheck is a free, open fact-checking engine for everyone.
              </p>
              <div className="flex items-center gap-3">
                <a
                  href="https://twitter.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full border border-background/20 flex items-center justify-center hover:bg-background/10 transition-colors"
                  aria-label="Twitter"
                  data-testid="link-social-twitter"
                >
                  <Twitter className="w-4 h-4" />
                </a>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full border border-background/20 flex items-center justify-center hover:bg-background/10 transition-colors"
                  aria-label="GitHub"
                  data-testid="link-social-github"
                >
                  <Github className="w-4 h-4" />
                </a>
                <span className="ml-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-background/20 text-[11px] font-medium text-background/60">
                  <Github className="w-3 h-3" />
                  Open Source
                </span>
              </div>
            </div>

            {/* Links column */}
            <div>
              <h4 className="text-sm font-semibold text-background/80 uppercase tracking-wider mb-4">Platform</h4>
              <ul className="space-y-2.5">
                {[
                  { href: "/about", label: "About" },
                  { href: "/about", label: "Methodology" },
                  { href: "/history", label: "Archive" },
                  { href: "#", label: "API Access" },
                  { href: "#", label: "Privacy Policy" },
                  { href: "#", label: "Contact" },
                ].map(({ href, label }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-background/50 hover:text-background transition-colors"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Newsletter column */}
            <div>
              <h4 className="text-sm font-semibold text-background/80 uppercase tracking-wider mb-2">Weekly Alerts</h4>
              <p className="text-sm text-background/50 mb-4 leading-relaxed">
                Get weekly misinformation alerts and top fact-checks in your inbox.
              </p>
              {subscribed ? (
                <div className="flex items-center gap-2 text-sm text-emerald-400 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  You're subscribed. Stay sharp.
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex gap-2" data-testid="form-newsletter">
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="flex-1 bg-background/10 border-background/20 text-background placeholder:text-background/30 focus-visible:ring-primary/50 text-sm h-9"
                    data-testid="input-newsletter-email"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    className="gap-1.5 h-9 bg-primary text-primary-foreground hover:bg-primary/90 border-0"
                    data-testid="button-newsletter-subscribe"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Subscribe</span>
                  </Button>
                </form>
              )}
            </div>
          </div>

          <div className="border-t border-background/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-background/30 font-serif italic">
              ArthCheck — Precise, transparent fact-checking for everyone.
            </p>
            <p className="text-xs text-background/30">
              &copy; {new Date().getFullYear()} ArthCheck. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
