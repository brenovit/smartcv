import { tool } from "ai";
import { z } from "zod";
import { logAchievement, getTimelineEntries } from "../db/index.js";
import { generateTailoredCV } from "./cvGenerator.js";

export const logAchievementTool = tool({
  description:
    "Log a concrete work achievement or project milestone to the timeline once context (Role/Timeframe + Action + Tech + Result) is clear.",
  parameters: z.object({
    company: z.string().optional().describe("Company or organization name (e.g. Acme Corp)"),
    role: z.string().optional().describe("Job title or role (e.g. Senior Backend Engineer)"),
    timeframe: z.string().optional().describe("Date, month/year or period (e.g. Q3 2025, 2024-Present)"),
    rawNote: z.string().describe("Original user transcript or spoken statement"),
    refinedSummary: z
      .string()
      .describe("Refined description strictly formatted in Google's XYZ format ('Accomplished X, measured by Y, by doing Z')"),
    metrics: z
      .string()
      .optional()
      .describe("Measurable impact numbers (e.g. 'Reduced p99 latency by 45%, saved $50k/mo')"),
    techStack: z
      .array(z.string())
      .describe("List of tools, languages, databases, or cloud infrastructure used"),
    category: z.enum([
      "Performance",
      "Architecture",
      "DevOps",
      "Product",
      "Mentorship",
    ]).describe("Primary category of the achievement"),
  }),
  execute: async (args: any) => {
    const entry = logAchievement({
      company: args.company,
      role: args.role,
      timeframe: args.timeframe,
      rawNote: args.rawNote,
      refinedSummary: args.refinedSummary,
      metrics: args.metrics,
      techStack: args.techStack,
      category: args.category,
    });

    return {
      status: "saved",
      id: entry.id,
      summary: entry.refinedSummary,
      category: entry.category,
    };
  },
} as any);

export const queryTimelineTool = tool({
  description:
    "Query past recorded achievements from the user's career timeline to answer context questions or review accomplishments.",
  parameters: z.object({
    category: z.string().optional().describe("Filter by category (Performance, Architecture, DevOps, Product, Mentorship)"),
    search: z.string().optional().describe("Keyword search (e.g. 'TypeScript', 'Google', 'migration')"),
  }),
  execute: async (args: any) => {
    const entries = getTimelineEntries({
      category: args.category,
      search: args.search,
    });

    return {
      count: entries.length,
      entries: entries.map((e) => ({
        id: e.id,
        company: e.company,
        role: e.role,
        timeframe: e.timeframe,
        refinedSummary: e.refinedSummary,
        metrics: e.metrics,
        techStack: e.techStack ? JSON.parse(e.techStack) : [],
        category: e.category,
      })),
    };
  },
} as any);

export const generateCVTool = tool({
  description:
    "Generate a tailored executive CV draft in Markdown based on recorded timeline achievements.",
  parameters: z.object({
    targetRole: z.string().optional().describe("Desired role title (e.g. Staff Engineer, Lead Architect)"),
    category: z.string().optional().describe("Focus category filter (e.g. Performance, Architecture)"),
  }),
  execute: async (args: any) => {
    const cvMarkdown = generateTailoredCV({
      targetRole: args.targetRole,
      category: args.category,
    });

    return {
      status: "generated",
      targetRole: args.targetRole || "Executive CV",
      cvMarkdown,
    };
  },
} as any);
