import Database from "better-sqlite3";
import path from "node:path";
import { computeUnifiedDiff } from "../src/versioning/diffEngine.ts";
import type { CvVersion, CvVersionSummary, CreateVersionPayload } from "../src/versioning/types.ts";

export class VersionDatabase {
  private db: Database.Database;

  constructor(dbPath: string = path.resolve(process.cwd(), "career.db")) {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cv_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tag TEXT NOT NULL,
        message TEXT NOT NULL,
        adoc_content TEXT NOT NULL,
        css_content TEXT NOT NULL,
        adoc_diff TEXT,
        css_diff TEXT,
        adoc_additions INTEGER DEFAULT 0,
        adoc_deletions INTEGER DEFAULT 0,
        css_additions INTEGER DEFAULT 0,
        css_deletions INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);
  }

  public getAllVersions(): CvVersionSummary[] {
    const stmt = this.db.prepare(`
      SELECT 
        id, 
        tag, 
        message, 
        adoc_additions as adocAdditions, 
        adoc_deletions as adocDeletions, 
        css_additions as cssAdditions, 
        css_deletions as cssDeletions, 
        created_at as createdAt,
        length(adoc_content) as adocSize,
        length(css_content) as cssSize
      FROM cv_versions 
      ORDER BY id DESC
    `);

    return stmt.all() as CvVersionSummary[];
  }

  public getVersionById(id: number): CvVersion | null {
    const stmt = this.db.prepare(`
      SELECT 
        id, 
        tag, 
        message, 
        adoc_content as adocContent, 
        css_content as cssContent, 
        adoc_diff as adocDiff, 
        css_diff as cssDiff, 
        adoc_additions as adocAdditions, 
        adoc_deletions as adocDeletions, 
        css_additions as cssAdditions, 
        css_deletions as cssDeletions, 
        created_at as createdAt
      FROM cv_versions 
      WHERE id = ?
    `);

    const row = stmt.get(id);
    return (row as CvVersion) || null;
  }

  public getLatestVersion(): CvVersion | null {
    const stmt = this.db.prepare(`
      SELECT 
        id, 
        tag, 
        message, 
        adoc_content as adocContent, 
        css_content as cssContent, 
        adoc_diff as adocDiff, 
        css_diff as cssDiff, 
        adoc_additions as adocAdditions, 
        adoc_deletions as adocDeletions, 
        css_additions as cssAdditions, 
        css_deletions as cssDeletions, 
        created_at as createdAt
      FROM cv_versions 
      ORDER BY id DESC 
      LIMIT 1
    `);

    const row = stmt.get();
    return (row as CvVersion) || null;
  }

  public getVersionCount(): number {
    const stmt = this.db.prepare("SELECT count(*) as count FROM cv_versions");
    const res = stmt.get() as { count: number };
    return res.count;
  }

  public createVersion(payload: CreateVersionPayload): CvVersion {
    const latest = this.getLatestVersion();
    const count = this.getVersionCount();

    const tag = payload.tag?.trim() || `v1.${count}`;
    const message = payload.message?.trim() || (count === 0 ? "Initial resume and styles template" : `Snapshot ${tag}`);
    const createdAt = new Date().toISOString();

    const oldAdoc = latest ? latest.adocContent : "";
    const oldCss = latest ? latest.cssContent : "";

    const adocDiff = computeUnifiedDiff("cv.adoc", oldAdoc, payload.adocContent);
    const cssDiff = computeUnifiedDiff("styles.css", oldCss, payload.cssContent);

    const insertStmt = this.db.prepare(`
      INSERT INTO cv_versions (
        tag,
        message,
        adoc_content,
        css_content,
        adoc_diff,
        css_diff,
        adoc_additions,
        adoc_deletions,
        css_additions,
        css_deletions,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insertStmt.run(
      tag,
      message,
      payload.adocContent,
      payload.cssContent,
      adocDiff.diffText,
      cssDiff.diffText,
      adocDiff.additions,
      adocDiff.deletions,
      cssDiff.additions,
      cssDiff.deletions,
      createdAt
    );

    const newId = Number(info.lastInsertRowid);
    return this.getVersionById(newId)!;
  }

  public deleteVersion(id: number): boolean {
    const stmt = this.db.prepare("DELETE FROM cv_versions WHERE id = ?");
    const result = stmt.run(id);
    return result.changes > 0;
  }
}
