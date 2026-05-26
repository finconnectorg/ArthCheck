import { Router } from "express";
import { eq, desc, sql, and, ilike, or, gte } from "drizzle-orm";
import { db, factChecksTable } from "@workspace/db";

const router = Router();

router.get("/explore/search", async (req, res): Promise<void> => {
  const q = (req.query.q as string | undefined)?.trim();
  const verdict = req.query.verdict as string | undefined;
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const offset = Number(req.query.offset ?? 0);

  const conditions: ReturnType<typeof eq>[] = [eq(factChecksTable.status, "completed")];

  if (q) {
    conditions.push(
      or(
        ilike(factChecksTable.content, `%${q}%`),
        ilike(factChecksTable.summary, `%${q}%`),
        ilike(factChecksTable.shareableVerdict, `%${q}%`),
      ) as ReturnType<typeof eq>,
    );
  }

  if (verdict && verdict !== "all") {
    conditions.push(eq(factChecksTable.verdict, verdict as never) as ReturnType<typeof eq>);
  }

  const results = await db
    .select()
    .from(factChecksTable)
    .where(and(...conditions))
    .orderBy(desc(factChecksTable.createdAt))
    .limit(limit)
    .offset(offset);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(factChecksTable)
    .where(and(...conditions));

  res.json({ results, total: countRow?.total ?? 0, q, verdict });
});

router.get("/explore/trending", async (_req, res): Promise<void> => {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const recent = await db
    .select()
    .from(factChecksTable)
    .where(and(eq(factChecksTable.status, "completed"), gte(factChecksTable.createdAt, since24h)))
    .orderBy(desc(factChecksTable.createdAt))
    .limit(10);

  if (recent.length < 5) {
    const fallback = await db
      .select()
      .from(factChecksTable)
      .where(eq(factChecksTable.status, "completed"))
      .orderBy(desc(factChecksTable.createdAt))
      .limit(10);
    res.json(fallback);
    return;
  }

  res.json(recent);
});

router.get("/explore/topics/:slug", async (req, res): Promise<void> => {
  const slug = req.params.slug.replace(/-/g, " ");
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const offset = Number(req.query.offset ?? 0);

  const results = await db
    .select()
    .from(factChecksTable)
    .where(
      and(
        eq(factChecksTable.status, "completed"),
        or(
          ilike(factChecksTable.content, `%${slug}%`),
          ilike(factChecksTable.summary, `%${slug}%`),
        ) as ReturnType<typeof eq>,
      ),
    )
    .orderBy(desc(factChecksTable.createdAt))
    .limit(limit)
    .offset(offset);

  res.json({ slug, results });
});

export default router;
