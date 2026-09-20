import type { DiffLine, DiffProposal, FileTarget } from "./types";

/**
 * Computes a simple line-by-line diff between two strings.
 */
export function computeLineDiff(original: string, updated: string): DiffLine[] {
  const origLines = original.split("\n");
  const updLines = updated.split("\n");

  const diff: DiffLine[] = [];
  const maxLen = Math.max(origLines.length, updLines.length);

  // If replacement matches or is simple replace
  let i = 0;
  let j = 0;

  while (i < origLines.length || j < updLines.length) {
    if (i < origLines.length && j < updLines.length && origLines[i] === updLines[j]) {
      diff.push({ type: "normal", content: origLines[i] });
      i++;
      j++;
    } else {
      // Look ahead to see if updated matches later or original matches later
      const matchInUpd = updLines.indexOf(origLines[i], j);
      const matchInOrig = origLines.indexOf(updLines[j], i);

      if (i < origLines.length && (matchInUpd === -1 || (matchInOrig !== -1 && matchInOrig <= matchInUpd))) {
        diff.push({ type: "delete", content: origLines[i] });
        i++;
      } else if (j < updLines.length) {
        diff.push({ type: "add", content: updLines[j] });
        j++;
      } else {
        if (i < origLines.length) {
          diff.push({ type: "delete", content: origLines[i++] });
        }
        if (j < updLines.length) {
          diff.push({ type: "add", content: updLines[j++] });
        }
      }
    }
  }

  return diff;
}

/**
 * Searches for a section in AsciiDoc (e.g., "== Professional Experience" or "=== Staff Software Engineer")
 * and extracts or replaces that section.
 */
export function updateDocumentSection(
  doc: string,
  sectionTitle: string,
  newContent: string
): { updatedDoc: string; originalSection: string; replacedSection: string; success: boolean } {
  // Normalize search title: strip leading '=' if provided by user/agent
  const cleanTitle = sectionTitle.replace(/^=+\s*/, "").trim();

  // Match line like: (=+) <title>
  // Case-insensitive match for the title
  const escaped = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const headerRegex = new RegExp(`(^|\\n)(={1,4})\\s+([^\n]*${escaped}[^\n]*)`, "i");
  const match = doc.match(headerRegex);

  if (!match || match.index === undefined) {
    return {
      updatedDoc: doc,
      originalSection: "",
      replacedSection: "",
      success: false,
    };
  }

  const matchIndex = match.index + (match[1] ? match[1].length : 0);
  const headerLevel = match[2].length;
  const matchedFullHeader = `${match[2]} ${match[3]}`;

  // Find the end of this section: next header of same or higher level (= to headerLevel)
  const remaining = doc.slice(matchIndex + matchedFullHeader.length);
  const nextSectionRegex = new RegExp(`(^|\\n)={1,${headerLevel}}\\s+[^\n]+`, "m");
  const nextMatch = remaining.match(nextSectionRegex);

  const sectionEndIndex = nextMatch && nextMatch.index !== undefined
    ? matchIndex + matchedFullHeader.length + nextMatch.index
    : doc.length;

  const originalSection = doc.slice(matchIndex, sectionEndIndex).trim();

  // If newContent doesn't include the header itself, prepend it
  let formattedNew = newContent.trim();
  if (!formattedNew.startsWith("=")) {
    formattedNew = `${matchedFullHeader}\n\n${formattedNew}`;
  }

  const updatedDoc =
    doc.slice(0, matchIndex) +
    formattedNew +
    "\n\n" +
    doc.slice(sectionEndIndex).replace(/^\n+/, "");

  return {
    updatedDoc,
    originalSection,
    replacedSection: formattedNew,
    success: true,
  };
}

/**
 * Modifies or inserts a CSS rule in styles.css
 */
export function modifyStyleRule(
  css: string,
  selector: string,
  declarations: string
): { updatedCss: string; originalRule: string; replacedRule: string; success: boolean } {
  const cleanSelector = selector.trim();
  const escaped = cleanSelector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const ruleRegex = new RegExp(`(${escaped}\\s*\\{[^}]*\\})`, "gi");

  const match = ruleRegex.exec(css);
  const cleanDeclarations = declarations.trim().replace(/^\{|\}$/g, "").trim();
  const newRule = `${cleanSelector} {\n  ${cleanDeclarations}\n}`;

  if (match) {
    const originalRule = match[1];
    const updatedCss = css.replace(match[1], newRule);
    return {
      updatedCss,
      originalRule,
      replacedRule: newRule,
      success: true,
    };
  }

  // If rule does not exist yet, append to end of css
  return {
    updatedCss: `${css.trim()}\n\n/* Added by AI Assistant */\n${newRule}\n`,
    originalRule: "/* New Rule */",
    replacedRule: newRule,
    success: true,
  };
}

/**
 * Creates a structured DiffProposal object
 */
export function createDiffProposal(
  targetFile: FileTarget,
  originalText: string,
  replacementText: string,
  explanation: string,
  sectionTitle?: string
): DiffProposal {
  return {
    id: `prop-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    targetFile,
    sectionTitle,
    originalText,
    replacementText,
    explanation,
    diffLines: computeLineDiff(originalText, replacementText),
    applied: false,
    rejected: false,
    timestamp: Date.now(),
  };
}
