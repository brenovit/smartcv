import express, { Request, Response } from "express";
import cors from "cors";
import path from "path";
import { generateText } from "ai";
import { ollama } from "ollama-ai-provider";
import {
  getTimelineEntries,
  logAchievement,
  updateTimelineEntry,
  deleteTimelineEntry,
  saveCVExport,
  getCVExports,
  AchievementInput,
} from "../db/index.js";
import { SYSTEM_PROMPT } from "../agent/persona.js";
import { logAchievementTool, queryTimelineTool, generateCVTool } from "../agent/tools.js";
import { generateTailoredCV } from "../agent/cvGenerator.js";
import { speak } from "../agent/audio.js";

const app = express();

app.use(cors());
app.use(express.json());

// Serve static frontend files from public/
const publicDir = path.join(process.cwd(), "public");
app.use(express.static(publicDir));

// Health check endpoint
app.get("/api/health", (_req: Request, res: Response) => {
  const modelName = process.env.OLLAMA_MODEL || "qwen2.5-coder:14b";
  res.json({
    status: "ok",
    model: modelName,
    timestamp: new Date().toISOString(),
  });
});

// Timeline Endpoints
app.get("/api/timeline", (req: Request, res: Response) => {
  const category = typeof req.query.category === "string" ? (req.query.category as string) : undefined;
  const search = typeof req.query.search === "string" ? (req.query.search as string) : undefined;

  const rawEntries = getTimelineEntries({ category, search });
  const entries = rawEntries.map((e) => ({
    ...e,
    techStack: e.techStack ? JSON.parse(e.techStack) : [],
  }));

  res.json({ entries });
});

app.post("/api/timeline", (req: Request, res: Response) => {
  const { company, role, timeframe, rawNote, refinedSummary, metrics, techStack, category } = req.body;

  if (!rawNote || !refinedSummary) {
    res.status(400).json({ error: "rawNote and refinedSummary are required" });
    return;
  }

  const parsedTechStack: string[] = Array.isArray(techStack)
    ? (techStack as string[])
    : typeof techStack === "string"
    ? techStack.split(",").map((s: string) => s.trim()).filter(Boolean)
    : [];

  const achievementInput: AchievementInput = {
    company: typeof company === "string" ? (company as string) : undefined,
    role: typeof role === "string" ? (role as string) : undefined,
    timeframe: typeof timeframe === "string" ? (timeframe as string) : undefined,
    rawNote: String(rawNote),
    refinedSummary: String(refinedSummary),
    metrics: typeof metrics === "string" ? (metrics as string) : undefined,
    techStack: parsedTechStack,
    category: typeof category === "string" ? (category as string) : "Performance",
  };

  const entry = logAchievement(achievementInput);

  res.json({
    entry: {
      ...entry,
      techStack: entry.techStack ? JSON.parse(entry.techStack) : [],
    },
  });
});

app.put("/api/timeline/:id", (req: Request, res: Response) => {
  const idStr = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(idStr, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid ID parameter" });
    return;
  }

  const updates: Partial<AchievementInput> = {};
  if (typeof req.body.company === "string") updates.company = req.body.company as string;
  if (typeof req.body.role === "string") updates.role = req.body.role as string;
  if (typeof req.body.timeframe === "string") updates.timeframe = req.body.timeframe as string;
  if (typeof req.body.rawNote === "string") updates.rawNote = req.body.rawNote as string;
  if (typeof req.body.refinedSummary === "string") updates.refinedSummary = req.body.refinedSummary as string;
  if (typeof req.body.metrics === "string") updates.metrics = req.body.metrics as string;
  if (Array.isArray(req.body.techStack)) updates.techStack = req.body.techStack as string[];
  if (typeof req.body.category === "string") updates.category = req.body.category as string;

  const updated = updateTimelineEntry(id, updates);
  if (!updated) {
    res.status(404).json({ error: "Timeline entry not found" });
    return;
  }

  res.json({
    entry: {
      ...updated,
      techStack: updated.techStack ? JSON.parse(updated.techStack) : [],
    },
  });
});

app.delete("/api/timeline/:id", (req: Request, res: Response) => {
  const idStr = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(idStr, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid ID parameter" });
    return;
  }

  const success = deleteTimelineEntry(id);
  if (!success) {
    res.status(404).json({ error: "Timeline entry not found" });
    return;
  }

  res.json({ status: "deleted", id });
});

// AI Chat Interaction Endpoint
app.post("/api/chat", async (req: Request, res: Response) => {
  try {
    const { messages = [], audioSpeak = false } = req.body;
    const modelName = process.env.OLLAMA_MODEL || "qwen2.5-coder:14b";

    // Ensure system prompt is prepended
    const fullMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages.filter((m: any) => m.role !== "system"),
    ];

    const result = await (generateText as any)({
      model: ollama(modelName) as any,
      tools: {
        logAchievement: logAchievementTool,
        queryTimeline: queryTimelineTool,
        generateCV: generateCVTool,
      },
      maxSteps: 4,
      messages: fullMessages,
    });

    // Optionally speak response out loud if requested
    if (audioSpeak && result.text) {
      speak(result.text).catch(() => {});
    }

    res.json({
      text: result.text,
      steps: result.steps?.map((s: any) => ({
        toolCalls: s.toolCalls,
        toolResults: s.toolResults,
      })),
    });
  } catch (error: any) {
    console.error("Error in /api/chat:", error);
    res.status(500).json({
      error: "AI Generation failed",
      details: error.message || String(error),
    });
  }
});

// CV Generator & Exporter Endpoints
app.post("/api/generate-cv", (req: Request, res: Response) => {
  const { targetRole, category, selectedIds } = req.body;
  const cvMarkdown = generateTailoredCV({ targetRole, category, selectedIds });
  res.json({ cvMarkdown });
});

app.post("/api/save-cv", (req: Request, res: Response) => {
  const { title, targetRole, contentMarkdown } = req.body;
  if (!title || !contentMarkdown) {
    res.status(400).json({ error: "title and contentMarkdown are required" });
    return;
  }

  const saved = saveCVExport(title, targetRole || "Executive CV", contentMarkdown);
  res.json({ cvExport: saved });
});

app.get("/api/cv-exports", (_req: Request, res: Response) => {
  const exportsList = getCVExports();
  res.json({ exports: exportsList });
});

// Fallback to index.html for SPA routing
app.get("*", (_req: Request, res: Response) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

export default app;
