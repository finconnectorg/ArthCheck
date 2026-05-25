import { ShieldCheck, Crosshair, Scale, Lock, BookOpen } from "lucide-react";

export function About() {
  return (
    <div className="container mx-auto px-4 py-16 max-w-3xl">
      <div className="text-center mb-16">
        <h1 className="text-4xl md:text-5xl font-serif font-bold mb-6">Methodology</h1>
        <p className="text-xl text-muted-foreground leading-relaxed">
          ArthCheck operates on a strict, deterministic evaluation protocol designed to isolate facts from narrative manipulation.
        </p>
      </div>

      <div className="prose prose-slate dark:prose-invert prose-lg max-w-none">
        <div className="bg-muted/30 p-8 rounded-xl border border-border mb-12">
          <h2 className="text-2xl font-bold mt-0 flex items-center gap-3">
            <Crosshair className="text-primary w-6 h-6" /> The Evaluation Engine
          </h2>
          <p>
            When a claim is submitted, our systems do not simply search for matching keywords. We break down complex narratives into atomic, falsifiable claims. Each atomic claim is independently verified against a curated tier of authoritative sources: academic journals, recognized news agencies, government datasets, and primary documentation.
          </p>
        </div>

        <h3 className="flex items-center gap-2 border-b border-border/50 pb-2">
          <Scale className="text-primary w-5 h-5" /> Verdict Classifications
        </h3>
        <ul className="space-y-4 my-8 list-none pl-0">
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-true))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">True</div>
            <span>The claim is entirely accurate, with no significant omissions or framing issues.</span>
          </li>
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-mostly-true))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">Mostly True</div>
            <span>The core claim is accurate but may lack context or contain minor inaccuracies that do not change the fundamental truth.</span>
          </li>
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-mixed))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">Mixed</div>
            <span>The claim contains significant elements of both truth and falsehood, often combining real statistics with false conclusions.</span>
          </li>
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-mostly-false))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">Mostly False</div>
            <span>The core claim is false, though it may contain a tiny grain of truth used as a deceptive anchor.</span>
          </li>
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-false))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">False</div>
            <span>The claim is entirely inaccurate and has no basis in fact.</span>
          </li>
          <li className="flex items-start gap-4">
            <div className="px-3 py-1 bg-[hsl(var(--verdict-unverifiable))] text-white text-xs font-bold uppercase tracking-wider rounded shrink-0 mt-1">Unverifiable</div>
            <span>Sufficient evidence does not exist to prove or disprove the claim.</span>
          </li>
        </ul>

        <h3 className="flex items-center gap-2 border-b border-border/50 pb-2">
          <ShieldCheck className="text-primary w-5 h-5" /> The Accuracy Score
        </h3>
        <p>
          The Accuracy Score (0-100) represents a weighted aggregation of all atomic claims within a submission. It penalizes severe falsehoods heavily while offering nuance for mostly true statements that require minor context correction. A score of 100 represents pristine accuracy; 0 represents complete fabrication.
        </p>

        <h3 className="flex items-center gap-2 border-b border-border/50 pb-2">
          <Lock className="text-primary w-5 h-5" /> Independence & Privacy
        </h3>
        <p>
          ArthCheck stores submissions to improve its public database, but we never store personally identifiable information associated with the submitter. Our source curation is neutral, apolitical, and subject to regular algorithmic audits to prevent bias drift.
        </p>
      </div>
    </div>
  );
}
