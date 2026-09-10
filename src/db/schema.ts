import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const timeline = sqliteTable("timeline", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  timestamp: text("timestamp"),
  company: text("company"),
  role: text("role"),
  timeframe: text("timeframe"),
  rawNote: text("rawNote").notNull(),
  refinedSummary: text("refinedSummary").notNull(),
  metrics: text("metrics"),
  techStack: text("techStack"), // JSON stringified array of tags
  category: text("category"), // Performance, Architecture, DevOps, Product, Mentorship
  createdAt: text("createdAt"),
  updatedAt: text("updatedAt"),
});

export const cvExports = sqliteTable("cv_exports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  targetRole: text("targetRole").notNull(),
  contentMarkdown: text("contentMarkdown").notNull(),
  createdAt: text("createdAt").notNull(),
});

export type TimelineItem = typeof timeline.$inferSelect;
export type NewTimelineItem = typeof timeline.$inferInsert;
export type CVExport = typeof cvExports.$inferSelect;
export type NewCVExport = typeof cvExports.$inferInsert;
