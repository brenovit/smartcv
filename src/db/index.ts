import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { eq, desc, like, or, and } from "drizzle-orm";
import { timeline, cvExports, TimelineItem, NewTimelineItem } from "./schema.js";

const sqlite = new Database("career.db");
export const db = drizzle(sqlite);

// Database Auto-Initialization & Schema Safe Upgrade
function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS timeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT,
      company TEXT,
      role TEXT,
      timeframe TEXT,
      rawNote TEXT NOT NULL,
      refinedSummary TEXT NOT NULL,
      metrics TEXT,
      techStack TEXT,
      category TEXT,
      createdAt TEXT,
      updatedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS cv_exports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      targetRole TEXT NOT NULL,
      contentMarkdown TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);

  // Ensure missing columns exist if migrating from old schema
  const tableInfo = sqlite.pragma("table_info(timeline)") as Array<{ name: string }>;
  const existingCols = new Set(tableInfo.map((c) => c.name));

  if (!existingCols.has("company")) sqlite.exec("ALTER TABLE timeline ADD COLUMN company TEXT;");
  if (!existingCols.has("role")) sqlite.exec("ALTER TABLE timeline ADD COLUMN role TEXT;");
  if (!existingCols.has("timeframe")) sqlite.exec("ALTER TABLE timeline ADD COLUMN timeframe TEXT;");
  if (!existingCols.has("createdAt")) sqlite.exec("ALTER TABLE timeline ADD COLUMN createdAt TEXT;");
  if (!existingCols.has("updatedAt")) sqlite.exec("ALTER TABLE timeline ADD COLUMN updatedAt TEXT;");
}

initDb();

export interface TimelineFilterOptions {
  category?: string;
  search?: string;
  limit?: number;
}

export function getTimelineEntries(options?: TimelineFilterOptions): TimelineItem[] {
  const query = db.select().from(timeline);

  const conditions = [];

  if (options?.category && options.category !== "All") {
    conditions.push(eq(timeline.category, options.category));
  }

  if (options?.search && options.search.trim()) {
    const searchTerm = `%${options.search.trim()}%`;
    conditions.push(
      or(
        like(timeline.refinedSummary, searchTerm),
        like(timeline.rawNote, searchTerm),
        like(timeline.company, searchTerm),
        like(timeline.role, searchTerm),
        like(timeline.techStack, searchTerm),
        like(timeline.metrics, searchTerm)
      )
    );
  }

  if (conditions.length > 0) {
    const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);
    return query.where(whereClause).orderBy(desc(timeline.id)).all();
  }

  return query.orderBy(desc(timeline.id)).all();
}

export function getTimelineEntryById(id: number): TimelineItem | undefined {
  const results = db.select().from(timeline).where(eq(timeline.id, id)).all();
  return results[0];
}

export interface AchievementInput {
  company?: string;
  role?: string;
  timeframe?: string;
  rawNote: string;
  refinedSummary: string;
  metrics?: string;
  techStack?: string[];
  category?: string;
}

export function logAchievement(input: AchievementInput): TimelineItem {
  const now = new Date().toISOString();
  const techStackJson = input.techStack ? JSON.stringify(input.techStack) : JSON.stringify([]);

  const result = db
    .insert(timeline)
    .values({
      timestamp: now,
      company: input.company || null,
      role: input.role || null,
      timeframe: input.timeframe || null,
      rawNote: input.rawNote,
      refinedSummary: input.refinedSummary,
      metrics: input.metrics || null,
      techStack: techStackJson,
      category: input.category || "Performance",
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();

  return result;
}

export function updateTimelineEntry(id: number, updates: Partial<AchievementInput>): TimelineItem | undefined {
  const existing = getTimelineEntryById(id);
  if (!existing) return undefined;

  const now = new Date().toISOString();
  const valuesToUpdate: Partial<NewTimelineItem> = {
    updatedAt: now,
  };

  if (updates.company !== undefined) valuesToUpdate.company = updates.company;
  if (updates.role !== undefined) valuesToUpdate.role = updates.role;
  if (updates.timeframe !== undefined) valuesToUpdate.timeframe = updates.timeframe;
  if (updates.rawNote !== undefined) valuesToUpdate.rawNote = updates.rawNote;
  if (updates.refinedSummary !== undefined) valuesToUpdate.refinedSummary = updates.refinedSummary;
  if (updates.metrics !== undefined) valuesToUpdate.metrics = updates.metrics;
  if (updates.techStack !== undefined) valuesToUpdate.techStack = JSON.stringify(updates.techStack);
  if (updates.category !== undefined) valuesToUpdate.category = updates.category;

  db.update(timeline).set(valuesToUpdate).where(eq(timeline.id, id)).run();
  return getTimelineEntryById(id);
}

export function deleteTimelineEntry(id: number): boolean {
  const existing = getTimelineEntryById(id);
  if (!existing) return false;

  db.delete(timeline).where(eq(timeline.id, id)).run();
  return true;
}

export function saveCVExport(title: string, targetRole: string, contentMarkdown: string) {
  const now = new Date().toISOString();
  return db
    .insert(cvExports)
    .values({
      title,
      targetRole,
      contentMarkdown,
      createdAt: now,
    })
    .returning()
    .get();
}

export function getCVExports() {
  return db.select().from(cvExports).orderBy(desc(cvExports.id)).all();
}

export { timeline, cvExports } from "./schema.js";
export * from "./schema.js";
