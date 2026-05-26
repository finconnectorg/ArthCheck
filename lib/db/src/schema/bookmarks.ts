import { pgTable, serial, integer, text, timestamp, unique } from "drizzle-orm/pg-core";
import { factChecksTable } from "./fact-checks";

export const bookmarksTable = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  factCheckId: integer("fact_check_id").notNull().references(() => factChecksTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.clerkUserId, t.factCheckId)]);

export type Bookmark = typeof bookmarksTable.$inferSelect;
