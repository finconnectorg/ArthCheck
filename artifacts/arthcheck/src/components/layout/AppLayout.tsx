import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ShieldCheck, History as HistoryIcon, Info, Twitter, Github, Send,
  Search, LogOut, LayoutDashboard, Settings, ChevronDown, Mail, Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Show, useClerk, useUser } from "@clerk/react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [, navigate] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  const displayName = user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress?.split("@")[0] ?? "Account";
  const initials = (user?.firstName?.[0] ?? user?.emailAddresses?.[0]?.emailAddress?.[0] ?? "U").toUpperCase();

  return (
    <div className="min-h-[100dvh] flex flex-col selection:bg-primary/20 selection:text-primary">
      {/* ── HEADER ──────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center group" data-testid="link-home-logo">
            <img
              src="/logo.jpg"
              alt="ArthCheck"
              className="h-9 w-auto transition-transform group-hover:scale-105"
            />
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/explore"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors px-2 py-1 rounded"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Explore</span>
            </Link>
            <Link
              href="/history"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors px-2 py-1 rounded"
              data-testid="link-nav-history"
            >
              <HistoryIcon className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
            </Link>
            <Link
              href="/about"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors px-2 py-1 rounded"
              data-testid="link-nav-methodology"
            >
              <Info className="w-4 h-4" />
              <span className="hidden sm:inline">Methodology</span>
            </Link>

            {/* Auth buttons */}
            <Show when="signed-out">
              <Button
                variant="ghost"
                size="sm"
                className="ml-1 text-sm"
                onClick={() => navigate("/sign-in")}
              >
                Sign in
              </Button>
              <Button
                size="sm"
                className="ml-1 text-sm"
                onClick={() => navigate("/sign-up")}
              >
                Get started
              </Button>
            </Show>

            <Show when="signed-in">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="ml-1 gap-1.5 text-sm">
                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                      {initials}
                    </div>
                    <span className="hidden sm:inline max-w-[80px] truncate">{displayName}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <div className="px-3 py-2 text-xs text-muted-foreground font-medium truncate">
                    {user?.emailAddresses?.[0]?.emailAddress}
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                    <LayoutDashboard className="w-4 h-4 mr-2" />
                    Dashboard
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/admin")}>
                    <Settings className="w-4 h-4 mr-2" />
                    Admin Panel
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => signOut({ redirectUrl: "/" })}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </Show>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
            {/* Brand column */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src="/logo.jpg" alt="ArthCheck" className="h-9 w-auto brightness-0 invert" />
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
                >
                  <Twitter className="w-4 h-4" />
                </a>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full border border-background/20 flex items-center justify-center hover:bg-background/10 transition-colors"
                  aria-label="GitHub"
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
                  { href: "/explore", label: "Explore" },
                  { href: "/dashboard", label: "My Dashboard" },
                  { href: "#", label: "Privacy Policy" },
                ].map(({ href, label }) => (
                  <li key={label}>
                    <Link href={href} className="text-sm text-background/50 hover:text-background transition-colors">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support column */}
            <div>
              <h4 className="text-sm font-semibold text-background/80 uppercase tracking-wider mb-4">Support</h4>
              <ul className="space-y-3">
                <li>
                  <a
                    href="mailto:finconnectorg@gmail.com"
                    className="flex items-start gap-2 text-sm text-background/50 hover:text-background transition-colors group"
                  >
                    <Mail className="w-4 h-4 shrink-0 mt-0.5 text-background/40 group-hover:text-background/70 transition-colors" />
                    <span>finconnectorg@gmail.com</span>
                  </a>
                </li>
                <li>
                  <a
                    href="tel:+918570019453"
                    className="flex items-start gap-2 text-sm text-background/50 hover:text-background transition-colors group"
                  >
                    <Phone className="w-4 h-4 shrink-0 mt-0.5 text-background/40 group-hover:text-background/70 transition-colors" />
                    <span>+91 8570019453</span>
                  </a>
                </li>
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
