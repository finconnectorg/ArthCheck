import { Router } from "express";
import { eq, desc, sql, and, gte, lte, lt, or } from "drizzle-orm";
import { db, factChecksTable, claimsTable } from "@workspace/db";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

router.get("/admin/stats", requireAuth, async (_req, res): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [overall] = await db.select({
    total: sql<number>`count(*)::int`,
    completed: sql<number>`count(*) filter (where status = 'completed')::int`,
    analyzing: sql<number>`count(*) filter (where status = 'analyzing')::int`,
    failed: sql<number>`count(*) filter (where status = 'failed')::int`,
    trueCount: sql<number>`count(*) filter (where verdict = 'true' or verdict = 'mostly_true')::int`,
    falseCount: sql<number>`count(*) filter (where verdict = 'false' or verdict = 'mostly_false')::int`,
    mixedCount: sql<number>`count(*) filter (where verdict = 'mixed')::int`,
    avgAccuracy: sql<number | null>`round(avg(accuracy_score)::numeric, 1)`,
    flaggedCount: sql<number>`count(*) filter (where flagged_for_review = true)::int`,
  }).from(factChecksTable);

  const [todayRow] = await db.select({ count: sql<number>`count(*)::int` }).from(factChecksTable).where(gte(factChecksTable.createdAt, today));
  const [weekRow] = await db.select({ count: sql<number>`count(*)::int` }).from(factChecksTable).where(gte(factChecksTable.createdAt, weekAgo));

  res.json({
    ...overall,
    checksToday: todayRow?.count ?? 0,
    checksThisWeek: weekRow?.count ?? 0,
  });
});

router.get("/admin/review-queue", requireAuth, async (req, res): Promise<void> => {
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const offset = Number(req.query.offset ?? 0);

  const flagged = await db
    .select()
    .from(factChecksTable)
    .where(
      and(
        eq(factChecksTable.status, "completed"),
        or(
          eq(factChecksTable.flaggedForReview, true),
          sql`EXISTS (SELECT 1 FROM claims WHERE claims.fact_check_id = fact_checks.id AND claims.confidence_score < 60)`,
        ),
      ),
    )
    .orderBy(desc(factChecksTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json(flagged);
});

router.patch("/admin/checks/:id/verdict", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const { verdict, note } = req.body as { verdict: string; note?: string };

  if (!verdict) {
    res.status(400).json({ error: "verdict required" });
    return;
  }

  const [check] = await db.select().from(factChecksTable).where(eq(factChecksTable.id, id)).limit(1);
  if (!check) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const [updated] = await db
    .update(factChecksTable)
    .set({
      verdict: verdict as never,
      flaggedForReview: false,
      ...(note ? { summary: note } : {}),
    })
    .where(eq(factChecksTable.id, id))
    .returning();

  res.json(updated);
});

router.get("/admin/recent-activity", requireAuth, async (_req, res): Promise<void> => {
  const recent = await db
    .select()
    .from(factChecksTable)
    .orderBy(desc(factChecksTable.createdAt))
    .limit(10);
  res.json(recent);
});

export default router;
