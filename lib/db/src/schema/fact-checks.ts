import { pgTable, serial, text, integer, boolean, timestamp, pgEnum, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const checkStatusEnum = pgEnum("check_status", ["pending", "analyzing", "completed", "failed"]);
export const verdictEnum = pgEnum("verdict", ["true", "mostly_true", "mixed", "mostly_false", "false", "unverifiable"]);
export const claimTypeEnum = pgEnum("claim_type", [
  "statistical",
  "attribution",
  "event",
  "causal",
  "predictive",
  "legal",
  "general",
]);

export const factChecksTable = pgTable("fact_checks", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  sourceUrl: text("source_url"),
  language: text("language").notNull().default("en"),
  status: checkStatusEnum("status").notNull().default("pending"),
  accuracyScore: integer("accuracy_score"),
  verdict: verdictEnum("verdict"),
  summary: text("summary"),
  manipulationTactics: text("manipulation_tactics"),
  sourceTrustScore: integer("source_trust_score"),
  shareableVerdict: text("shareable_verdict"),
  processingTimeMs: integer("processing_time_ms"),
  userId: text("user_id"),
  flaggedForReview: boolean("flagged_for_review").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertFactCheckSchema = createInsertSchema(factChecksTable).omit({ id: true, createdAt: true });
export type InsertFactCheck = z.infer<typeof insertFactCheckSchema>;
export type FactCheck = typeof factChecksTable.$inferSelect;

export const claimsTable = pgTable("claims", {
  id: serial("id").primaryKey(),
  factCheckId: integer("fact_check_id").notNull().references(() => factChecksTable.id, { onDelete: "cascade" }),
  claimText: text("claim_text").notNull(),
  claimType: claimTypeEnum("claim_type").default("general"),
  verdict: verdictEnum("verdict"),
  explanation: text("explanation"),
  claimedFigure: text("claimed_figure"),
  verifiedFigure: text("verified_figure"),
  deviationPct: real("deviation_pct"),
  redFlags: text("red_flags"),
  sourceLinks: text("source_links"),
  sourcesChecked: text("sources_checked"),
  primarySourceTrustScore: integer("primary_source_trust_score"),
  confidenceScore: integer("confidence_score"),
  orderIndex: integer("order_index").notNull().default(0),
});

export const insertClaimSchema = createInsertSchema(claimsTable).omit({ id: true });
export type InsertClaim = z.infer<typeof insertClaimSchema>;
export type Claim = typeof claimsTable.$inferSelect;
