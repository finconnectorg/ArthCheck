import { Link } from "wouter";
import { ShieldCheck, History as HistoryIcon, Info } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] flex flex-col selection:bg-primary/20 selection:text-primary">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-sm transition-transform group-hover:scale-105">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="font-serif font-bold text-xl tracking-tight">ArthCheck</span>
          </Link>
          
          <nav className="flex items-center gap-6">
            <Link href="/history" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors">
              <HistoryIcon className="w-4 h-4" />
              History
            </Link>
            <Link href="/about" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors">
              <Info className="w-4 h-4" />
              Methodology
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {children}
      </main>

      <footer className="border-t border-border/40 bg-muted/30 py-8 mt-auto">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm text-muted-foreground font-serif italic">
            ArthCheck — Precise, transparent fact-checking for everyone.
          </p>
        </div>
      </footer>
    </div>
  );
}
