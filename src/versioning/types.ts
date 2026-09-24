export interface CvVersion {
  id: number;
  tag: string;
  message: string;
  adocContent: string;
  cssContent: string;
  adocDiff: string;
  cssDiff: string;
  adocAdditions: number;
  adocDeletions: number;
  cssAdditions: number;
  cssDeletions: number;
  createdAt: string;
}

export interface CvVersionSummary {
  id: number;
  tag: string;
  message: string;
  adocAdditions: number;
  adocDeletions: number;
  cssAdditions: number;
  cssDeletions: number;
  createdAt: string;
  adocSize: number;
  cssSize: number;
}

export interface CreateVersionPayload {
  tag?: string;
  message?: string;
  adocContent: string;
  cssContent: string;
}

export interface DiffResult {
  diffText: string;
  additions: number;
  deletions: number;
  hasChanges: boolean;
}

export interface UnifiedDiffLine {
  type: "header" | "hunk" | "add" | "delete" | "normal";
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DirtyState {
  isDirty: boolean;
  adocDirty: boolean;
  cssDirty: boolean;
  adocDiff: DiffResult;
  cssDiff: DiffResult;
}
