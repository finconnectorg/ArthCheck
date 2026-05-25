import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const checkStatusEnum = pgEnum("check_status", ["pending", "analyzing", "completed", "failed"]);
export const verdictEnum = pgEnum("verdict", ["true", "mostly_true", "mixed", "mostly_false", "false", "unverifiable"]);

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
  verdict: verdictEnum("verdict"),
  explanation: text("explanation"),
  claimedFigure: text("claimed_figure"),
  verifiedFigure: text("verified_figure"),
  sourceLinks: text("source_links"),
  confidenceScore: integer("confidence_score"),
  orderIndex: integer("order_index").notNull().default(0),
});

export const insertClaimSchema = createInsertSchema(claimsTable).omit({ id: true });
export type InsertClaim = z.infer<typeof insertClaimSchema>;
export type Claim = typeof claimsTable.$inferSelect;
