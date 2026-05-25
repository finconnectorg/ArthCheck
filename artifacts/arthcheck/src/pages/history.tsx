import { useListChecks } from "@workspace/api-client-react";
import { VerdictBadge } from "@/components/VerdictBadge";
import { AccuracyGauge } from "@/components/AccuracyGauge";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { FileText, Loader2, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

export function History() {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  
  const { data: checks, isLoading } = useListChecks({ limit: 100 });

  const filteredChecks = checks?.filter(check => {
    if (filter !== "all" && check.verdict !== filter) return false;
    if (search && !check.content.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <h1 className="text-4xl font-serif font-bold mb-3">Fact-Check Archive</h1>
          <p className="text-muted-foreground text-lg">Browse past verifications and analyses.</p>
        </div>
        
        <div className="flex items-center gap-4 w-full md:w-auto">
          <Input 
            placeholder="Search content..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full md:w-64"
          />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by verdict" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Verdicts</SelectItem>
              <SelectItem value="true">True</SelectItem>
              <SelectItem value="mostly_true">Mostly True</SelectItem>
              <SelectItem value="mixed">Mixed</SelectItem>
              <SelectItem value="mostly_false">Mostly False</SelectItem>
              <SelectItem value="false">False</SelectItem>
              <SelectItem value="unverifiable">Unverifiable</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredChecks?.length === 0 ? (
            <div className="text-center py-20 bg-muted/20 rounded-xl border border-border/40">
              <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium text-foreground mb-1">No records found</h3>
              <p className="text-muted-foreground">Try adjusting your filters.</p>
            </div>
          ) : (
            filteredChecks?.map((check) => (
              <Link key={check.id} href={`/check/${check.id}`}>
                <Card className="p-5 flex flex-col md:flex-row md:items-center gap-6 hover:border-primary/40 transition-colors cursor-pointer group bg-card shadow-sm hover:shadow-md">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-mono text-muted-foreground">
                        {new Date(check.createdAt).toLocaleDateString()}
                      </span>
                      <VerdictBadge verdict={check.verdict} size="sm" />
                    </div>
                    <h3 className="font-medium text-base line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                      {check.content}
                    </h3>
                  </div>
                  <div className="flex items-center gap-6 shrink-0 md:pl-6 md:border-l border-border/40">
                    <AccuracyGauge score={check.accuracyScore} size="sm" />
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0" />
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
