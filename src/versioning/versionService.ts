import type {
  CvVersion,
  CvVersionSummary,
  CreateVersionPayload,
  DirtyState,
  DiffResult,
} from "./types";
import { computeUnifiedDiff } from "./diffEngine";

const FALLBACK_STORAGE_KEY = "smartcv_versions_fallback";

export class VersionService {
  private isServerAvailable: boolean = true;

  /**
   * Check dirty state of current working files against the latest saved version or default baseline
   */
  public checkDirtyState(
    currentAdoc: string,
    currentCss: string,
    latestVersion: CvVersion | null
  ): DirtyState {
    const baselineAdoc = latestVersion ? latestVersion.adocContent : "";
    const baselineCss = latestVersion ? latestVersion.cssContent : "";

    const adocDiff: DiffResult = computeUnifiedDiff("cv.adoc", baselineAdoc, currentAdoc);
    const cssDiff: DiffResult = computeUnifiedDiff("styles.css", baselineCss, currentCss);

    const adocDirty = latestVersion ? adocDiff.hasChanges : currentAdoc.trim().length > 0;
    const cssDirty = latestVersion ? cssDiff.hasChanges : currentCss.trim().length > 0;

    return {
      isDirty: adocDirty || cssDirty,
      adocDirty,
      cssDirty,
      adocDiff,
      cssDiff,
    };
  }

  /**
   * Fetch all versions summaries from SQL backend, with localStorage fallback
   */
  public async fetchVersions(): Promise<CvVersionSummary[]> {
    try {
      const res = await fetch("/api/versions");
      if (res.ok) {
        this.isServerAvailable = true;
        const versions: CvVersionSummary[] = await res.json();
        // Keep fallback cache updated
        this.syncToFallbackCache(versions);
        return versions;
      }
    } catch (e) {
      console.warn("[VersionService] Backend unreachable, using fallback storage:", e);
      this.isServerAvailable = false;
    }

    return this.getFallbackVersions().map((v) => ({
      id: v.id,
      tag: v.tag,
      message: v.message,
      adocAdditions: v.adocAdditions,
      adocDeletions: v.adocDeletions,
      cssAdditions: v.cssAdditions,
      cssDeletions: v.cssDeletions,
      createdAt: v.createdAt,
      adocSize: v.adocContent.length,
      cssSize: v.cssContent.length,
    }));
  }

  /**
   * Fetch full version object by ID
   */
  public async getVersion(id: number): Promise<CvVersion | null> {
    if (this.isServerAvailable) {
      try {
        const res = await fetch(`/api/versions/${id}`);
        if (res.ok) {
          return await res.json();
        }
      } catch (e) {
        console.warn("[VersionService] Failed to fetch version from server:", e);
      }
    }

    const fallbackList = this.getFallbackVersions();
    return fallbackList.find((v) => v.id === id) || null;
  }

  /**
   * Fetch latest saved version
   */
  public async getLatestVersion(): Promise<CvVersion | null> {
    if (this.isServerAvailable) {
      try {
        const res = await fetch("/api/versions/latest");
        if (res.ok) {
          const data = await res.json();
          if (data && data.id) return data;
        }
      } catch (e) {
        console.warn("[VersionService] Failed to fetch latest version from server:", e);
      }
    }

    const fallbackList = this.getFallbackVersions();
    return fallbackList.length > 0 ? fallbackList[0] : null;
  }

  /**
   * Save a new version snapshot with git-like diff calculation
   */
  public async saveVersion(payload: CreateVersionPayload): Promise<CvVersion> {
    if (this.isServerAvailable) {
      try {
        const res = await fetch("/api/versions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const created: CvVersion = await res.json();
          this.saveToFallbackList(created);
          return created;
        }
      } catch (e) {
        console.warn("[VersionService] Save to server failed, falling back to local storage:", e);
      }
    }

    // Fallback: local snapshot creation
    return this.createFallbackVersion(payload);
  }

  /**
   * Delete a version by ID
   */
  public async deleteVersion(id: number): Promise<boolean> {
    if (this.isServerAvailable) {
      try {
        const res = await fetch(`/api/versions/${id}`, { method: "DELETE" });
        if (res.ok) {
          this.deleteFromFallback(id);
          return true;
        }
      } catch (e) {
        console.warn("[VersionService] Delete on server failed:", e);
      }
    }

    this.deleteFromFallback(id);
    return true;
  }

  // --- Local Fallback Storage Helpers ---

  private getFallbackVersions(): CvVersion[] {
    try {
      const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      console.error("[VersionService] Failed to parse local fallback versions:", e);
    }
    return [];
  }

  private saveToFallbackList(version: CvVersion) {
    const list = this.getFallbackVersions();
    const filtered = list.filter((v) => v.id !== version.id);
    filtered.unshift(version);
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(filtered.slice(0, 50)));
  }

  private deleteFromFallback(id: number) {
    const list = this.getFallbackVersions();
    const filtered = list.filter((v) => v.id !== id);
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(filtered));
  }

  private syncToFallbackCache(summaries: CvVersionSummary[]) {
    // Keep IDs in fallback cache aligned
    const current = this.getFallbackVersions();
    const validIds = new Set(summaries.map((s) => s.id));
    const pruned = current.filter((v) => validIds.has(v.id));
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(pruned));
  }

  private createFallbackVersion(payload: CreateVersionPayload): CvVersion {
    const list = this.getFallbackVersions();
    const latest = list.length > 0 ? list[0] : null;
    const count = list.length;

    const tag = payload.tag?.trim() || `v1.${count}`;
    const message = payload.message?.trim() || (count === 0 ? "Initial resume and styles template" : `Snapshot ${tag}`);
    const createdAt = new Date().toISOString();

    const adocDiff = computeUnifiedDiff("cv.adoc", latest ? latest.adocContent : "", payload.adocContent);
    const cssDiff = computeUnifiedDiff("styles.css", latest ? latest.cssContent : "", payload.cssContent);

    const newVersion: CvVersion = {
      id: Date.now(),
      tag,
      message,
      adocContent: payload.adocContent,
      cssContent: payload.cssContent,
      adocDiff: adocDiff.diffText,
      cssDiff: cssDiff.diffText,
      adocAdditions: adocDiff.additions,
      adocDeletions: adocDiff.deletions,
      cssAdditions: cssDiff.additions,
      cssDeletions: cssDiff.deletions,
      createdAt,
    };

    list.unshift(newVersion);
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(list));
    return newVersion;
  }
}
