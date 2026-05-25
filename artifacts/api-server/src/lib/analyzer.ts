import { anthropic } from "@workspace/integrations-anthropic-ai";
import { db, factChecksTable, claimsTable } from "@workspace/db";
import type { FactCheck } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

type SendFn = (data: object) => void;

type ClaimType = "statistical" | "attribution" | "event" | "causal" | "predictive" | "legal" | "general";
type Verdict = "true" | "mostly_true" | "mixed" | "mostly_false" | "false" | "unverifiable";

interface ExtractedClaim {
  claimText: string;
  claimType: ClaimType;
  sourceCategory: "government" | "financial" | "health_science" | "international" | "legal" | "viral_general";
}

interface VerifiedClaim {
  claimText: string;
  claimType: ClaimType;
  verdict: Verdict;
  score: number;
  explanation: string;
  claimedFigure: string | null;
  verifiedFigure: string | null;
  deviationPct: number | null;
  redFlags: string[];
  sourcesChecked: string[];
  sourceLinks: string[];
  primarySourceTrustScore: number;
  confidenceScore: number;
}

interface FullAnalysis {
  overallScore: number;
  verdict: Verdict;
  summary: string;
  shareableVerdict: string;
  manipulationTactics: string[];
  sourceTrustScore: number;
  dateFlags: string[];
  claims: VerifiedClaim[];
}

// ── Stage 1: Claim Extraction & Classification ────────────────────────────────

const EXTRACT_SYSTEM = `You are an expert claim extraction engine for ArthCheck, an AI fact-checking platform.
Your job is to parse input text and extract every distinct, verifiable factual claim — no opinions, no rhetorical questions.
Classify each claim by type and route it to the most appropriate source category.
Be thorough: a single paragraph may contain 3-8 distinct claims.`;

async function extractClaims(content: string, send: SendFn): Promise<ExtractedClaim[]> {
  send({ progress: "Parsing and extracting individual claims...", step: "extract" });

  const prompt = `Extract and classify every verifiable factual claim from this text.

Return a JSON array with this structure:
[
  {
    "claimText": "<exact claim extracted from text>",
    "claimType": <"statistical"|"attribution"|"event"|"causal"|"predictive"|"legal"|"general">,
    "sourceCategory": <"government"|"financial"|"health_science"|"international"|"legal"|"viral_general">
  }
]

Claim type definitions:
- statistical: contains numbers, percentages, growth figures, statistics
- attribution: quotes a person, institution, or study
- event: asserts something happened or is happening
- causal: asserts A caused B
- predictive: asserts something will happen
- legal: involves law, constitution, court ruling, regulation
- general: factual assertion that doesn't fit other categories

Source category routing:
- government: policy, government actions, official statistics, parliament
- financial: economy, markets, banking, RBI, SEBI, GDP, inflation, trade
- health_science: medical claims, disease, vaccines, scientific research
- international: foreign affairs, geopolitics, international organizations
- legal: courts, laws, constitutional matters
- viral_general: viral forwards, social media claims, celebrity claims

Text to analyze:
---
${content}
---

Return ONLY a JSON array, no markdown, no extra text.`;

  let jsonText = "";
  const stream = anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    system: EXTRACT_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      jsonText += event.delta.text;
    }
  }

  const cleaned = jsonText.trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
  const claims = JSON.parse(cleaned) as ExtractedClaim[];
  return claims;
}

// ── Stage 2: Multi-Layer Verification ────────────────────────────────────────

const SOURCE_KNOWLEDGE: Record<string, string> = {
  government: "PIB (pib.gov.in), india.gov.in, Ministry press releases, Lok Sabha and Rajya Sabha records, Gazette of India, State government portals, Election Commission of India",
  financial: "Reserve Bank of India (rbi.org.in) data warehouse, SEBI circulars, Ministry of Finance, World Bank Open Data, IMF Data, FRED (Federal Reserve Economic Data), NSE/BSE official data, MOSPI (Ministry of Statistics), Bloomberg public data",
  health_science: "WHO official statements, ICMR (Indian Council of Medical Research), PubMed/NIH, CDC, Nature/Lancet/NEJM abstracts, Ministry of Health & Family Welfare India",
  international: "UN official press releases, MEA India, Reuters wire service, AP, AFP, official embassy statements",
  legal: "Supreme Court of India judgments (sci.gov.in), Indian Kanoon, Ministry of Law & Justice, Constitution of India",
  viral_general: "Snopes, PolitiFact, Alt News India, Boom Live, Vishvas News, AFP Fact Check, Google Fact Check Tools, established news archives",
};

const VERIFY_SYSTEM = `You are ArthCheck's multi-layer verification engine — a senior fact-checker with encyclopedic knowledge of government data, official statistics, scientific literature, and journalistic records.

You apply five verification layers to every claim:
- Layer A: Direct match search against official sources
- Layer B: Numerical accuracy check (calculate exact deviation %)
- Layer C: Source credibility and attribution verification
- Layer D: Manipulation tactics detection (cherry-picking, false urgency, emotional amplification, missing context, outdated content, impersonation signals, logical fallacies)
- Layer E: Date and recency verification

Scoring algorithm (start at 100):
- Directly contradicted by official source: -60
- Each numerical inaccuracy >5%: -15 per figure
- Unattributed claim with no verification: -30
- Each manipulation tactic detected: -10
- Old content recirculated: -20
- Missing context: -25
- Only 1 source confirms (vs 2+): -10
Floor: 0. Ceiling: 100.

Source trust scores:
- Government official body: 90–100
- International institution (UN, WHO, World Bank): 85–95
- Tier-1 journalism (Reuters, AP, Bloomberg): 80–90
- National established media: 65–80
- Regional media: 50–65
- Verified social account: 40–55
- Unverified/anonymous: 0–30

You are politically neutral and unbiased. Report facts only.`;

async function verifyClaim(claim: ExtractedClaim, index: number, total: number, send: SendFn): Promise<VerifiedClaim> {
  const sources = SOURCE_KNOWLEDGE[claim.sourceCategory] ?? SOURCE_KNOWLEDGE.viral_general;

  const prompt = `Verify the following claim using all five verification layers.

CLAIM (${index + 1}/${total}): "${claim.claimText}"
Claim type: ${claim.claimType}
Relevant sources to cross-reference: ${sources}

Apply all 5 verification layers and return a JSON object:
{
  "verdict": <"true"|"mostly_true"|"mixed"|"mostly_false"|"false"|"unverifiable">,
  "score": <0-100 integer using the scoring algorithm>,
  "explanation": "<detailed 2-4 sentence explanation citing specific source findings>",
  "claimedFigure": "<the exact number/stat/figure in the claim, or null>",
  "verifiedFigure": "<the correct figure from official sources, or null if not applicable>",
  "deviationPct": <percentage deviation as float if numerical, or null>,
  "redFlags": ["<specific red flag found>", ...],
  "sourcesChecked": ["<source name>", ...],
  "sourceLinks": ["<authoritative URL>", ...],
  "primarySourceTrustScore": <0-100 integer>,
  "confidenceScore": <0-100 integer>
}

Rules:
- redFlags: list ONLY flags that actually apply (cherry-picking, false urgency, emotional amplification, missing context, outdated content, false attribution, logical fallacy). Empty array if none.
- sourcesChecked: list each source/database you actually checked against.
- sourceLinks: real, authoritative URLs that verify or contradict the claim.
- deviationPct: null unless there is a specific number claimed. Calculate as |claimed - actual| / actual × 100.
- If the claim cannot be verified at all, set verdict to "unverifiable" and score to 50.

Return ONLY valid JSON, no markdown.`;

  let jsonText = "";
  const stream = anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: VERIFY_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      jsonText += event.delta.text;
    }
  }

  const cleaned = jsonText.trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
  const result = JSON.parse(cleaned);

  return {
    claimText: claim.claimText,
    claimType: claim.claimType,
    verdict: result.verdict,
    score: Math.min(100, Math.max(0, Math.round(result.score))),
    explanation: result.explanation,
    claimedFigure: result.claimedFigure ?? null,
    verifiedFigure: result.verifiedFigure ?? null,
    deviationPct: result.deviationPct ?? null,
    redFlags: Array.isArray(result.redFlags) ? result.redFlags : [],
    sourcesChecked: Array.isArray(result.sourcesChecked) ? result.sourcesChecked : [],
    sourceLinks: Array.isArray(result.sourceLinks) ? result.sourceLinks : [],
    primarySourceTrustScore: result.primarySourceTrustScore ?? 50,
    confidenceScore: result.confidenceScore ?? 50,
  };
}

// ── Stage 3: Manipulation + Final Report ─────────────────────────────────────

const REPORT_SYSTEM = `You are ArthCheck's final report compiler. Given verified claim data, you produce the overall assessment, detect overarching manipulation patterns, and generate a plain-language summary suitable for general audiences.`;

async function generateReport(
  content: string,
  verifiedClaims: VerifiedClaim[],
  send: SendFn
): Promise<Omit<FullAnalysis, "claims">> {
  send({ progress: "Compiling manipulation analysis and final verdict...", step: "report" });

  const claimSummaries = verifiedClaims
    .map((c, i) => `Claim ${i + 1} [${c.claimType}] Score:${c.score} Verdict:${c.verdict} RedFlags:${c.redFlags.join(", ") || "none"}`)
    .join("\n");

  const prompt = `You have verified ${verifiedClaims.length} claims from the following content.

ORIGINAL CONTENT:
---
${content.slice(0, 2000)}
---

CLAIM VERIFICATION RESULTS:
${claimSummaries}

Now generate the final report. Return JSON:
{
  "overallScore": <0-100 integer — weighted average, main claims weighted more>,
  "verdict": <"true"|"mostly_true"|"mixed"|"mostly_false"|"false"|"unverifiable">,
  "summary": "<3-4 sentence assessment for a general audience. Cite specific findings. Plain language.>",
  "shareableVerdict": "<ONE concise sentence summarizing the verdict, suitable for sharing>",
  "manipulationTactics": ["<specific overarching manipulation pattern detected>", ...],
  "sourceTrustScore": <0-100 — overall credibility of the content's implicit/explicit sources>,
  "dateFlags": ["<any date-related flags like 'outdated content recirculated'>", ...]
}

Verdict thresholds: 90–100=true, 70–89=mostly_true, 50–69=mixed, 25–49=mostly_false, 0–24=false.
Return ONLY valid JSON, no markdown.`;

  let jsonText = "";
  const stream = anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: REPORT_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      jsonText += event.delta.text;
    }
  }

  const cleaned = jsonText.trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
  return JSON.parse(cleaned);
}

// ── Main Entry Point ──────────────────────────────────────────────────────────

export async function analyzeContent(check: FactCheck, send: SendFn, _db: typeof db): Promise<void> {
  const startTime = Date.now();

  // Stage 1: Extract claims
  let extractedClaims: ExtractedClaim[];
  try {
    extractedClaims = await extractClaims(check.content, send);
    if (!extractedClaims || extractedClaims.length === 0) {
      extractedClaims = [{ claimText: check.content, claimType: "general", sourceCategory: "viral_general" }];
    }
  } catch (err) {
    logger.error({ err }, "Claim extraction failed, using full content as single claim");
    extractedClaims = [{ claimText: check.content, claimType: "general", sourceCategory: "viral_general" }];
  }

  const claimCount = extractedClaims.length;
  send({ progress: `Found ${claimCount} distinct claim${claimCount !== 1 ? "s" : ""}. Beginning verification...`, step: "classify", claimCount });

  // Stage 2: Verify each claim sequentially (to avoid rate limits)
  const verifiedClaims: VerifiedClaim[] = [];
  for (let i = 0; i < extractedClaims.length; i++) {
    const claim = extractedClaims[i];
    send({
      progress: `Verifying claim ${i + 1}/${claimCount}: "${claim.claimText.slice(0, 60)}..."`,
      step: "verify",
      claimIndex: i,
      claimCount,
    });

    try {
      const verified = await verifyClaim(claim, i, claimCount, send);
      verifiedClaims.push(verified);
    } catch (err) {
      logger.error({ err, claim: claim.claimText }, "Claim verification failed, using fallback");
      verifiedClaims.push({
        claimText: claim.claimText,
        claimType: claim.claimType,
        verdict: "unverifiable",
        score: 50,
        explanation: "This claim could not be verified at this time.",
        claimedFigure: null,
        verifiedFigure: null,
        deviationPct: null,
        redFlags: [],
        sourcesChecked: [],
        sourceLinks: [],
        primarySourceTrustScore: 0,
        confidenceScore: 0,
      });
    }
  }

  // Stage 3: Generate overall report
  let report: Omit<FullAnalysis, "claims">;
  try {
    report = await generateReport(check.content, verifiedClaims, send);
  } catch (err) {
    logger.error({ err }, "Report generation failed, computing from claims");
    const avgScore = verifiedClaims.reduce((s, c) => s + c.score, 0) / verifiedClaims.length;
    const allTactics = [...new Set(verifiedClaims.flatMap((c) => c.redFlags))];
    const score = Math.round(avgScore);
    report = {
      overallScore: score,
      verdict: score >= 90 ? "true" : score >= 70 ? "mostly_true" : score >= 50 ? "mixed" : score >= 25 ? "mostly_false" : "false",
      summary: "Analysis completed with partial results.",
      shareableVerdict: "Analysis completed.",
      manipulationTactics: allTactics,
      sourceTrustScore: 50,
      dateFlags: [],
    };
  }

  send({ progress: "Saving results to database...", step: "store" });

  const processingTimeMs = Date.now() - startTime;

  // Store fact-check result
  await db
    .update(factChecksTable)
    .set({
      status: "completed",
      accuracyScore: Math.min(100, Math.max(0, Math.round(report.overallScore))),
      verdict: report.verdict,
      summary: report.summary,
      shareableVerdict: report.shareableVerdict,
      manipulationTactics: report.manipulationTactics.length > 0 ? report.manipulationTactics.join(" | ") : null,
      sourceTrustScore: report.sourceTrustScore,
      processingTimeMs,
      completedAt: new Date(),
    })
    .where(eq(factChecksTable.id, check.id));

  send({ progress: "Saving claim-by-claim breakdown...", step: "claims" });

  // Store each verified claim
  for (let i = 0; i < verifiedClaims.length; i++) {
    const c = verifiedClaims[i];
    await db.insert(claimsTable).values({
      factCheckId: check.id,
      claimText: c.claimText,
      claimType: c.claimType,
      verdict: c.verdict,
      explanation: c.explanation,
      claimedFigure: c.claimedFigure,
      verifiedFigure: c.verifiedFigure,
      deviationPct: c.deviationPct,
      redFlags: c.redFlags.length > 0 ? JSON.stringify(c.redFlags) : null,
      sourceLinks: c.sourceLinks.length > 0 ? JSON.stringify(c.sourceLinks) : null,
      sourcesChecked: c.sourcesChecked.length > 0 ? JSON.stringify(c.sourcesChecked) : null,
      primarySourceTrustScore: c.primarySourceTrustScore,
      confidenceScore: c.confidenceScore,
      orderIndex: i,
    });
  }

  logger.info({ checkId: check.id, processingTimeMs, claimCount: verifiedClaims.length }, "Analysis complete");
}
