import { getTimelineEntries, TimelineItem } from "../db/index.js";

export interface CVOptions {
  targetRole?: string;
  category?: string;
  selectedIds?: number[];
}

export function generateTailoredCV(options: CVOptions = {}): string {
  let entries = getTimelineEntries({ category: options.category });

  if (options.selectedIds && options.selectedIds.length > 0) {
    const idSet = new Set(options.selectedIds);
    entries = entries.filter((e) => idSet.has(e.id));
  }

  const roleTitle = options.targetRole?.trim() || "Senior Software Engineer / Technical Leader";

  // Aggregate tech stack tags
  const allTech = new Set<string>();
  entries.forEach((e) => {
    if (e.techStack) {
      try {
        const tags: string[] = JSON.parse(e.techStack);
        tags.forEach((t) => allTech.add(t));
      } catch {
        // ignore parse error
      }
    }
  });

  // Group entries by Company + Role
  const groups = new Map<string, TimelineItem[]>();

  entries.forEach((entry) => {
    const company = entry.company || "Independent Projects & Consulting";
    const role = entry.role || "Software Engineer";
    const key = `${company} --- ${role}`;

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(entry);
  });

  let md = `# Executive Career Summary\n\n`;
  md += `**Target Role:** ${roleTitle}\n`;
  md += `**Generated:** ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}\n\n`;

  md += `---\n\n`;

  // Core Tech Skills Section
  if (allTech.size > 0) {
    md += `## 🛠 Core Technical Stack & Capabilities\n\n`;
    const techList = Array.from(allTech).sort();
    md += techList.map((t) => `\`${t}\``).join(" • ") + `\n\n`;
    md += `---\n\n`;
  }

  // Key Accomplishments (Google XYZ Format)
  md += `## 📈 High-Impact Achievements (XYZ Format)\n\n`;

  if (entries.length === 0) {
    md += `*No accomplishments recorded yet. Use the Voice AI Coach to record your first milestone!*\n`;
    return md;
  }

  groups.forEach((items, key) => {
    const [company, role] = key.split(" --- ");
    const latestTimeframe = items.find((i) => i.timeframe)?.timeframe || "Recent";

    md += `### ${role} | **${company}** \n`;
    md += `*Period: ${latestTimeframe}*\n\n`;

    items.forEach((item) => {
      md += `- **${item.refinedSummary}**\n`;
      if (item.metrics) {
        md += `  - *Key Impact:* ${item.metrics}\n`;
      }
      if (item.techStack) {
        try {
          const tags: string[] = JSON.parse(item.techStack);
          if (tags.length > 0) {
            md += `  - *Technologies:* ${tags.join(", ")}\n`;
          }
        } catch {
          // fallback ignore
        }
      }
    });
    md += `\n`;
  });

  return md;
}
