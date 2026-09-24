import type { DiffResult, UnifiedDiffLine } from "./types";

interface EditOp {
  type: "equal" | "delete" | "insert";
  oldLine?: string;
  newLine?: string;
  oldIndex?: number;
  newIndex?: number;
}

/**
 * Computes an edit sequence between oldLines and newLines using LCS algorithm.
 */
function computeEditOperations(oldLines: string[], newLines: string[]): EditOp[] {
  const m = oldLines.length;
  const n = newLines.length;

  // Short-circuit: both empty
  if (m === 0 && n === 0) return [];

  // Short-circuit: old is empty, all inserts
  if (m === 0) {
    return newLines.map((line, idx) => ({
      type: "insert",
      newLine: line,
      newIndex: idx + 1,
    }));
  }

  // Short-circuit: new is empty, all deletes
  if (n === 0) {
    return oldLines.map((line, idx) => ({
      type: "delete",
      oldLine: line,
      oldIndex: idx + 1,
    }));
  }

  // Standard Myers/LCS dynamic programming matrix
  // For memory safety with very large files, limit DP matrix or slice
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to find the edit sequence
  const ops: EditOp[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      ops.unshift({
        type: "equal",
        oldLine: oldLines[i - 1],
        newLine: newLines[j - 1],
        oldIndex: i,
        newIndex: j,
      });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.unshift({
        type: "insert",
        newLine: newLines[j - 1],
        newIndex: j,
      });
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      ops.unshift({
        type: "delete",
        oldLine: oldLines[i - 1],
        oldIndex: i,
      });
      i--;
    }
  }

  return ops;
}

/**
 * Computes a standard git-style unified diff string and statistics between old and new text.
 */
export function computeUnifiedDiff(
  fileName: string,
  oldText: string,
  newText: string,
  contextLines: number = 3
): DiffResult {
  if (oldText === newText) {
    return {
      diffText: "",
      additions: 0,
      deletions: 0,
      hasChanges: false,
    };
  }

  const oldLines = oldText === "" ? [] : oldText.split("\n");
  const newLines = newText === "" ? [] : newText.split("\n");

  const ops = computeEditOperations(oldLines, newLines);

  let additions = 0;
  let deletions = 0;

  for (const op of ops) {
    if (op.type === "insert") additions++;
    if (op.type === "delete") deletions++;
  }

  if (additions === 0 && deletions === 0) {
    return {
      diffText: "",
      additions: 0,
      deletions: 0,
      hasChanges: false,
    };
  }

  // Group operations into hunks with context
  const hunks: {
    oldStart: number;
    oldCount: number;
    newStart: number;
    newCount: number;
    lines: { prefix: " " | "+" | "-"; text: string }[];
  }[] = [];

  let currentHunkLines: { prefix: " " | "+" | "-"; text: string; oldIdx?: number; newIdx?: number }[] = [];
  let hunkOldStart = 1;
  let hunkNewStart = 1;

  for (let idx = 0; idx < ops.length; idx++) {
    const op = ops[idx];

    if (op.type !== "equal") {
      // Changed line: include leading context if starting a new hunk
      if (currentHunkLines.length === 0) {
        const leadingContextStart = Math.max(0, idx - contextLines);
        for (let c = leadingContextStart; c < idx; c++) {
          const cOp = ops[c];
          if (cOp.type === "equal") {
            currentHunkLines.push({
              prefix: " ",
              text: cOp.oldLine ?? "",
              oldIdx: cOp.oldIndex,
              newIdx: cOp.newIndex,
            });
          }
        }
        hunkOldStart = currentHunkLines.length > 0 && currentHunkLines[0].oldIdx ? currentHunkLines[0].oldIdx : (op.oldIndex ?? 1);
        hunkNewStart = currentHunkLines.length > 0 && currentHunkLines[0].newIdx ? currentHunkLines[0].newIdx : (op.newIndex ?? 1);
      }

      currentHunkLines.push({
        prefix: op.type === "insert" ? "+" : "-",
        text: (op.type === "insert" ? op.newLine : op.oldLine) ?? "",
        oldIdx: op.oldIndex,
        newIdx: op.newIndex,
      });
    } else {
      // Equal line: if in a hunk, either add trailing context or close hunk
      if (currentHunkLines.length > 0) {
        // Look ahead to check if another change occurs within 2 * contextLines
        let nextChangeDist = -1;
        for (let forward = idx; forward < Math.min(ops.length, idx + contextLines * 2 + 1); forward++) {
          if (ops[forward].type !== "equal") {
            nextChangeDist = forward - idx;
            break;
          }
        }

        if (nextChangeDist !== -1) {
          // Keep current hunk open because another edit is close
          currentHunkLines.push({
            prefix: " ",
            text: op.oldLine ?? "",
            oldIdx: op.oldIndex,
            newIdx: op.newIndex,
          });
        } else {
          // Trailing context
          currentHunkLines.push({
            prefix: " ",
            text: op.oldLine ?? "",
            oldIdx: op.oldIndex,
            newIdx: op.newIndex,
          });

          // Check if we hit context limit
          let trailingCount = 0;
          for (let b = currentHunkLines.length - 1; b >= 0; b--) {
            if (currentHunkLines[b].prefix === " ") trailingCount++;
            else break;
          }

          if (trailingCount >= contextLines) {
            // Trim trailing context if excess
            while (trailingCount > contextLines) {
              currentHunkLines.pop();
              trailingCount--;
            }

            // Close current hunk
            let oCount = 0;
            let nCount = 0;
            for (const l of currentHunkLines) {
              if (l.prefix === " " || l.prefix === "-") oCount++;
              if (l.prefix === " " || l.prefix === "+") nCount++;
            }

            hunks.push({
              oldStart: hunkOldStart,
              oldCount: oCount,
              newStart: hunkNewStart,
              newCount: nCount,
              lines: currentHunkLines.map((l) => ({ prefix: l.prefix, text: l.text })),
            });
            currentHunkLines = [];
          }
        }
      }
    }
  }

  // If there's an unclosed hunk at the end
  if (currentHunkLines.length > 0) {
    let trailingCount = 0;
    for (let b = currentHunkLines.length - 1; b >= 0; b--) {
      if (currentHunkLines[b].prefix === " ") trailingCount++;
      else break;
    }
    while (trailingCount > contextLines) {
      currentHunkLines.pop();
      trailingCount--;
    }

    let oCount = 0;
    let nCount = 0;
    for (const l of currentHunkLines) {
      if (l.prefix === " " || l.prefix === "-") oCount++;
      if (l.prefix === " " || l.prefix === "+") nCount++;
    }

    hunks.push({
      oldStart: hunkOldStart,
      oldCount: oCount,
      newStart: hunkNewStart,
      newCount: nCount,
      lines: currentHunkLines.map((l) => ({ prefix: l.prefix, text: l.text })),
    });
  }

  // Format diff output
  const diffOutput: string[] = [
    `--- a/${fileName}`,
    `+++ b/${fileName}`,
  ];

  for (const hunk of hunks) {
    diffOutput.push(`@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@`);
    for (const line of hunk.lines) {
      diffOutput.push(`${line.prefix}${line.text}`);
    }
  }

  return {
    diffText: diffOutput.join("\n"),
    additions,
    deletions,
    hasChanges: additions > 0 || deletions > 0,
  };
}

/**
 * Parses a unified git diff string into structured items for rendering.
 */
export function parseUnifiedDiff(diffText: string): UnifiedDiffLine[] {
  if (!diffText.trim()) return [];

  const lines = diffText.split("\n");
  const result: UnifiedDiffLine[] = [];

  let currentOldLine = 1;
  let currentNewLine = 1;

  for (const line of lines) {
    if (line.startsWith("---") || line.startsWith("+++")) {
      result.push({ type: "header", content: line });
      continue;
    }

    if (line.startsWith("@@")) {
      // Parse hunk header: @@ -oldStart,oldCount +newStart,newCount @@
      const match = line.match(/@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
      if (match) {
        currentOldLine = parseInt(match[1], 10);
        currentNewLine = parseInt(match[2], 10);
      }
      result.push({ type: "hunk", content: line });
      continue;
    }

    if (line.startsWith("+")) {
      result.push({
        type: "add",
        content: line.slice(1),
        newLineNumber: currentNewLine++,
      });
    } else if (line.startsWith("-")) {
      result.push({
        type: "delete",
        content: line.slice(1),
        oldLineNumber: currentOldLine++,
      });
    } else {
      // Normal / context line (starts with space or empty)
      const content = line.startsWith(" ") ? line.slice(1) : line;
      result.push({
        type: "normal",
        content,
        oldLineNumber: currentOldLine++,
        newLineNumber: currentNewLine++,
      });
    }
  }

  return result;
}
