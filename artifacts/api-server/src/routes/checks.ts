import { Router, type IRouter } from "express";
import { eq, desc, sql, and, gte } from "drizzle-orm";
import { db, factChecksTable, claimsTable } from "@workspace/db";
import {
  CreateCheckBody,
  GetCheckParams,
  AnalyzeCheckParams,
  ListChecksQueryParams,
  GetRecentVerdictsQueryParams,
} from "@workspace/api-zod";
import { analyzeContent } from "../lib/analyzer";

const router: IRouter = Router();

router.get("/checks/stats", async (req, res): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [stats] = await db
    .select({
      totalChecks: sql<number>`count(*)::int`,
      completedChecks: sql<number>`count(*) filter (where status = 'completed')::int`,
      trueCount: sql<number>`count(*) filter (where verdict = 'true')::int`,
      falseCount: sql<number>`count(*) filter (where verdict = 'false')::int`,
      mixedCount: sql<number>`count(*) filter (where verdict = 'mixed')::int`,
      avgAccuracyScore: sql<number | null>`avg(accuracy_score)`,
      checksToday: sql<number>`count(*) filter (where created_at >= ${today.toISOString()}::timestamptz)::int`,
    })
    .from(factChecksTable);

  res.json(stats);
});

router.get("/checks/recent-verdicts", async (req, res): Promise<void> => {
  const query = GetRecentVerdictsQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit ?? 5) : 5;

  const checks = await db
    .select()
    .from(factChecksTable)
    .where(eq(factChecksTable.status, "completed"))
    .orderBy(desc(factChecksTable.completedAt))
    .limit(limit);

  res.json(checks);
});

router.get("/checks", async (req, res): Promise<void> => {
  const query = ListChecksQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit ?? 20) : 20;
  const offset = query.success ? (query.data.offset ?? 0) : 0;

  const checks = await db
    .select()
    .from(factChecksTable)
    .orderBy(desc(factChecksTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json(checks);
});

router.post("/checks", async (req, res): Promise<void> => {
  const parsed = CreateCheckBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [check] = await db
    .insert(factChecksTable)
    .values({
      content: parsed.data.content,
      sourceUrl: parsed.data.sourceUrl ?? null,
      language: parsed.data.language ?? "en",
      status: "pending",
    })
    .returning();

  res.status(202).json(check);
});

router.get("/checks/:id", async (req, res): Promise<void> => {
  const params = GetCheckParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [check] = await db
    .select()
    .from(factChecksTable)
    .where(eq(factChecksTable.id, params.data.id));

  if (!check) {
    res.status(404).json({ error: "Fact-check not found" });
    return;
  }

  const claims = await db
    .select()
    .from(claimsTable)
    .where(eq(claimsTable.factCheckId, check.id))
    .orderBy(claimsTable.orderIndex);

  res.json({ ...check, claims });
});

router.post("/checks/:id/analyze", async (req, res): Promise<void> => {
  const params = AnalyzeCheckParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [check] = await db
    .select()
    .from(factChecksTable)
    .where(eq(factChecksTable.id, params.data.id));

  if (!check) {
    res.status(404).json({ error: "Fact-check not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    await db
      .update(factChecksTable)
      .set({ status: "analyzing" })
      .where(eq(factChecksTable.id, check.id));

    send({ progress: "Extracting claims from content...", step: "extract" });

    await analyzeContent(check, send, db);

    send({ done: true });
    res.end();
  } catch (err) {
    req.log.error({ err }, "Analysis failed");
    await db
      .update(factChecksTable)
      .set({ status: "failed" })
      .where(eq(factChecksTable.id, check.id));
    send({ error: "Analysis failed", done: true });
    res.end();
  }
});

export default router;
