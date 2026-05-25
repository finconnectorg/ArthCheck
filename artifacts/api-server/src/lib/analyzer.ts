import { anthropic } from "@workspace/integrations-anthropic-ai";
import { db, factChecksTable, claimsTable } from "@workspace/db";
import type { FactCheck } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

type SendFn = (data: object) => void;

interface ClaimAnalysis {
  claimText: string;
  verdict: "true" | "mostly_true" | "mixed" | "mostly_false" | "false" | "unverifiable";
  explanation: string;
  claimedFigure: string | null;
  verifiedFigure: string | null;
  sourceLinks: string[];
  confidenceScore: number;
}

interface FullAnalysis {
  accuracyScore: number;
  verdict: "true" | "mostly_true" | "mixed" | "mostly_false" | "false" | "unverifiable";
  summary: string;
  manipulationTactics: string | null;
  claims: ClaimAnalysis[];
}

const SYSTEM_PROMPT = `You are ArthCheck, an expert AI fact-checker with access to world knowledge up to your training cutoff. You analyze text for factual accuracy with political neutrality and journalistic rigor.

Your analysis must:
1. Identify every checkable claim in the text
2. Verify each claim against known facts, official data, and established sources
3. Detect manipulation tactics (emotional language, misleading statistics, cherry-picking, false equivalence, etc.)
4. Provide specific source references for verification
5. Give an honest, unbiased assessment

Verdicts:
- "true": Factually accurate
- "mostly_true": Mostly accurate with minor caveats
- "mixed": Contains both true and false elements
- "mostly_false": Mostly inaccurate but has a kernel of truth
- "false": Factually incorrect
- "unverifiable": Cannot be verified with available information

Be specific about figures, dates, and data. When claims involve numbers, always provide the verified figure if different.`;

export async function analyzeContent(
  check: FactCheck,
  send: SendFn,
  _db: typeof db
): Promise<void> {
  send({ progress: "Identifying claims in the content...", step: "extract" });

  const prompt = `Analyze the following content for factual accuracy. Return a JSON object with this exact structure:

{
  "accuracyScore": <0-100 integer>,
  "verdict": <"true"|"mostly_true"|"mixed"|"mostly_false"|"false"|"unverifiable">,
  "summary": "<2-3 sentence summary of the overall accuracy assessment>",
  "manipulationTactics": "<description of any manipulation tactics detected, or null if none>",
  "claims": [
    {
      "claimText": "<the specific claim extracted from the text>",
      "verdict": <"true"|"mostly_true"|"mixed"|"mostly_false"|"false"|"unverifiable">,
      "explanation": "<detailed explanation of why this verdict was reached>",
      "claimedFigure": "<the specific figure/number/statistic claimed, or null>",
      "verifiedFigure": "<the correct verified figure, or null if same or not applicable>",
      "sourceLinks": ["<authoritative source URL>", ...],
      "confidenceScore": <0-100 integer>
    }
  ]
}

Content to analyze:
---
${check.content}
---

${check.sourceUrl ? `Original source URL: ${check.sourceUrl}` : ""}

Return ONLY valid JSON, no markdown, no extra text.`;

  send({ progress: "Running AI analysis with Claude...", step: "analyze" });

  let jsonText = "";

  const stream = anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: prompt }],
  });

  let tokenCount = 0;
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      jsonText += event.delta.text;
      tokenCount++;
      if (tokenCount % 50 === 0) {
        send({ progress: "Analyzing claims and cross-referencing sources...", step: "verify" });
      }
    }
  }

  send({ progress: "Storing analysis results...", step: "store" });

  let analysis: FullAnalysis;
  try {
    const cleaned = jsonText.trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
    analysis = JSON.parse(cleaned) as FullAnalysis;
  } catch (err) {
    logger.error({ err, jsonText: jsonText.slice(0, 500) }, "Failed to parse AI analysis JSON");
    throw new Error("Failed to parse AI analysis response");
  }

  await db
    .update(factChecksTable)
    .set({
      status: "completed",
      accuracyScore: Math.min(100, Math.max(0, Math.round(analysis.accuracyScore))),
      verdict: analysis.verdict,
      summary: analysis.summary,
      manipulationTactics: analysis.manipulationTactics ?? null,
      completedAt: new Date(),
    })
    .where(eq(factChecksTable.id, check.id));

  send({ progress: "Saving claim-by-claim breakdown...", step: "claims" });

  for (let i = 0; i < analysis.claims.length; i++) {
    const c = analysis.claims[i];
    await db.insert(claimsTable).values({
      factCheckId: check.id,
      claimText: c.claimText,
      verdict: c.verdict,
      explanation: c.explanation,
      claimedFigure: c.claimedFigure ?? null,
      verifiedFigure: c.verifiedFigure ?? null,
      sourceLinks: c.sourceLinks.length > 0 ? JSON.stringify(c.sourceLinks) : null,
      confidenceScore: c.confidenceScore,
      orderIndex: i,
    });
  }
}
