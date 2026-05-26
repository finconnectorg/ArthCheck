import { Router } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { db, factChecksTable, bookmarksTable, watchlistTable } from "@workspace/db";
import { requireAuth, type AuthedRequest } from "../middlewares/requireAuth";

const router = Router();

router.get("/users/me", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const [checksRow, bookmarksRow, watchlistRow] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(factChecksTable).where(eq(factChecksTable.userId, userId)),
    db.select({ count: sql<number>`count(*)::int` }).from(bookmarksTable).where(eq(bookmarksTable.clerkUserId, userId)),
    db.select({ count: sql<number>`count(*)::int` }).from(watchlistTable).where(and(eq(watchlistTable.clerkUserId, userId), eq(watchlistTable.active, true))),
  ]);
  res.json({
    userId,
    checksCount: checksRow[0]?.count ?? 0,
    bookmarksCount: bookmarksRow[0]?.count ?? 0,
    watchlistCount: watchlistRow[0]?.count ?? 0,
  });
});

router.get("/users/me/checks", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const offset = Number(req.query.offset ?? 0);
  const verdict = req.query.verdict as string | undefined;
  const conditions = [eq(factChecksTable.userId, userId)];
  if (verdict) conditions.push(eq(factChecksTable.verdict, verdict as never));
  const checks = await db
    .select()
    .from(factChecksTable)
    .where(and(...conditions))
    .orderBy(desc(factChecksTable.createdAt))
    .limit(limit)
    .offset(offset);
  res.json(checks);
});

router.get("/users/me/bookmarks", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const offset = Number(req.query.offset ?? 0);
  const rows = await db
    .select({ bookmark: bookmarksTable, check: factChecksTable })
    .from(bookmarksTable)
    .innerJoin(factChecksTable, eq(bookmarksTable.factCheckId, factChecksTable.id))
    .where(eq(bookmarksTable.clerkUserId, userId))
    .orderBy(desc(bookmarksTable.createdAt))
    .limit(limit)
    .offset(offset);
  res.json(rows.map((r) => ({ ...r.check, bookmarkedAt: r.bookmark.createdAt })));
});

router.post("/users/me/bookmarks", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const factCheckId = Number(req.body.factCheckId);
  if (!factCheckId || Number.isNaN(factCheckId)) {
    res.status(400).json({ error: "factCheckId required" });
    return;
  }
  const [check] = await db.select().from(factChecksTable).where(eq(factChecksTable.id, factCheckId)).limit(1);
  if (!check) {
    res.status(404).json({ error: "Fact-check not found" });
    return;
  }
  const [existing] = await db.select().from(bookmarksTable).where(and(eq(bookmarksTable.clerkUserId, userId), eq(bookmarksTable.factCheckId, factCheckId))).limit(1);
  if (existing) {
    res.status(409).json({ error: "Already bookmarked" });
    return;
  }
  const [bookmark] = await db.insert(bookmarksTable).values({ clerkUserId: userId, factCheckId }).returning();
  res.status(201).json(bookmark);
});

router.delete("/users/me/bookmarks/:factCheckId", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const factCheckId = Number(req.params.factCheckId);
  await db.delete(bookmarksTable).where(and(eq(bookmarksTable.clerkUserId, userId), eq(bookmarksTable.factCheckId, factCheckId)));
  res.status(204).send();
});

router.get("/users/me/watchlist", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const items = await db.select().from(watchlistTable).where(eq(watchlistTable.clerkUserId, userId)).orderBy(desc(watchlistTable.createdAt));
  res.json(items);
});

router.post("/users/me/watchlist", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const keyword = (req.body.keyword as string | undefined)?.trim();
  const notifyEmail = req.body.notifyEmail !== false;
  if (!keyword) {
    res.status(400).json({ error: "keyword required" });
    return;
  }
  const [existing] = await db.select().from(watchlistTable).where(and(eq(watchlistTable.clerkUserId, userId), eq(watchlistTable.keyword, keyword))).limit(1);
  if (existing) {
    res.status(409).json({ error: "Keyword already in watchlist" });
    return;
  }
  const [item] = await db.insert(watchlistTable).values({ clerkUserId: userId, keyword, notifyEmail }).returning();
  res.status(201).json(item);
});

router.delete("/users/me/watchlist/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as AuthedRequest).userId;
  const id = Number(req.params.id);
  await db.delete(watchlistTable).where(and(eq(watchlistTable.id, id), eq(watchlistTable.clerkUserId, userId)));
  res.status(204).send();
});

router.post("/users/me/checks/:id/flag", requireAuth, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [check] = await db.select().from(factChecksTable).where(eq(factChecksTable.id, id)).limit(1);
  if (!check) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [updated] = await db.update(factChecksTable).set({ flaggedForReview: true }).where(eq(factChecksTable.id, id)).returning();
  res.json(updated);
});

export default router;
