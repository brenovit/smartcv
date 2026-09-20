import type { DiffProposal, FileTarget, LLMServerStatus } from "./types";
import {
  createDiffProposal,
  modifyStyleRule,
  updateDocumentSection,
} from "./mutations";

export interface CopilotConfig {
  ollamaEndpoint: string;
  lmstudioEndpoint: string;
  activeModel: string;
}

export class CopilotClient {
  private config: CopilotConfig;

  constructor(config?: Partial<CopilotConfig>) {
    this.config = {
      ollamaEndpoint: "/api/ollama",
      lmstudioEndpoint: "/api/lmstudio",
      activeModel: "",
      ...config,
    };
  }

  /**
   * Check connection to Ollama and LM Studio endpoints
   */
  public async checkStatus(): Promise<LLMServerStatus> {
    // 1. Try Ollama via Vite proxy
    try {
      const res = await fetch(`${this.config.ollamaEndpoint}/api/tags`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        const models = (data.models || []).map((m: any) => m.name || m.model);
        const model = this.config.activeModel || models[0] || "";
        return {
          online: true,
          provider: "ollama",
          model,
          availableModels: models,
          endpoint: this.config.ollamaEndpoint,
        };
      }
    } catch (_) {
      // Ollama not responding
    }

    // 2. Try LM Studio via Vite proxy
    try {
      const res = await fetch(`${this.config.lmstudioEndpoint}/v1/models`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        const models = (data.data || []).map((m: any) => m.id);
        const model = this.config.activeModel || models[0] || "";
        return {
          online: true,
          provider: "lmstudio",
          model,
          availableModels: models,
          endpoint: this.config.lmstudioEndpoint,
        };
      }
    } catch (_) {
      // LM Studio not responding
    }

    return {
      online: false,
      provider: "none",
      model: "",
      availableModels: [],
      endpoint: "",
      error: "No local LLM server detected on Ollama (11434) or LM Studio (1234).",
    };
  }

  /**
   * Send instruction to local LLM with current file context and parse tools/mutations
   */
  public async executeMutation(
    userPrompt: string,
    currentAdoc: string,
    currentCss: string,
    status: LLMServerStatus,
    onProgress?: (chunk: string) => void
  ): Promise<{ replyText: string; proposal?: DiffProposal }> {
    if (!status.online) {
      throw new Error(
        "Local LLM Server is unavailable. Please ensure Ollama or LM Studio is running locally."
      );
    }

    const systemPrompt = `You are SmartCV Copilot, an elite executive resume architect and technical scribe.
Your mission is to polish resumes using Google's XYZ formula:
"Accomplished [X], as measured by [Y], by doing [Z]" with measurable business impact, technical depth, and strong action verbs.

When the user asks to modify or improve their resume (cv.adoc) or styles (styles.css), you must decide whether to mutate a section in cv.adoc or a style in styles.css.

Current cv.adoc:
\`\`\`asciidoc
${currentAdoc}
\`\`\`

Current styles.css:
\`\`\`css
${currentCss}
\`\`\`

OUTPUT FORMAT INSTRUCTIONS:
You MUST respond with valid JSON in this exact structure (and no markdown ticks outside the JSON):
{
  "explanation": "Short 1-2 sentence executive explanation of what changes you made and why (highlighting STAR/XYZ impact).",
  "tool": "updateDocumentSection" | "modifyStyleRule" | "proposeFullDiff",
  "targetFile": "adoc" | "css",
  "sectionTitle": "Title of section if mutating section (e.g. 'Professional Experience' or 'CloudScale Inc.')",
  "newContent": "The complete rewritten content for this section or css rule or entire file.",
  "selector": "CSS selector if modifying CSS (e.g. 'h1' or '.lead')"
}

IMPORTANT:
- Keep explanation clear and concise.
- For cv.adoc, use standard AsciiDoc formatting (bullet points with '*', bold with '*word*', italic with '_word_').
- Ensure metrics and quantifiable impact are emphasized.`;

    let responseText = "";

    if (status.provider === "ollama") {
      const payload = {
        model: status.model || "qwen2.5-coder:14b",
        stream: false,
        format: "json",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      };

      const res = await fetch(`${this.config.ollamaEndpoint}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Ollama API error: ${res.status} - ${errText}`);
      }

      const data = await res.json();
      responseText = data.message?.content || "";
    } else {
      // LM Studio (OpenAI compatible)
      const payload = {
        model: status.model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.2,
      };

      const res = await fetch(`${this.config.lmstudioEndpoint}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`LM Studio API error: ${res.status} - ${errText}`);
      }

      const data = await res.json();
      responseText = data.choices?.[0]?.message?.content || "";
    }

    onProgress?.(responseText);

    // Parse JSON output from model
    return this.parseModelOutput(responseText, currentAdoc, currentCss);
  }

  private parseModelOutput(
    rawText: string,
    currentAdoc: string,
    currentCss: string
  ): { replyText: string; proposal?: DiffProposal } {
    let clean = rawText.trim();
    // Strip markdown code block if model wrapped JSON
    if (clean.startsWith("```json")) {
      clean = clean.replace(/^```json\s*/, "").replace(/```$/, "").trim();
    } else if (clean.startsWith("```")) {
      clean = clean.replace(/^```\s*/, "").replace(/```$/, "").trim();
    }

    let parsed: any = null;
    try {
      parsed = JSON.parse(clean);
    } catch (_) {
      // If parsing fails, return plain message
      return {
        replyText: rawText,
      };
    }

    const explanation = parsed.explanation || "Proposed document update.";
    const tool = parsed.tool;
    const targetFile: FileTarget = parsed.targetFile === "css" ? "css" : "adoc";

    if (tool === "modifyStyleRule" || targetFile === "css") {
      const selector = parsed.selector || "body";
      const newDeclarations = parsed.newContent || "";
      const result = modifyStyleRule(currentCss, selector, newDeclarations);
      const proposal = createDiffProposal(
        "css",
        result.originalRule,
        result.replacedRule,
        explanation,
        selector
      );
      return { replyText: explanation, proposal };
    }

    if (tool === "updateDocumentSection" && parsed.sectionTitle && parsed.newContent) {
      const result = updateDocumentSection(currentAdoc, parsed.sectionTitle, parsed.newContent);
      if (result.success && result.originalSection) {
        const proposal = createDiffProposal(
          "adoc",
          result.originalSection,
          result.replacedSection,
          explanation,
          parsed.sectionTitle
        );
        return { replyText: explanation, proposal };
      }
    }

    // Fallback or proposeFullDiff
    if (parsed.newContent) {
      const original = targetFile === "adoc" ? currentAdoc : currentCss;
      const proposal = createDiffProposal(
        targetFile,
        original,
        parsed.newContent,
        explanation,
        parsed.sectionTitle || "Full Document Update"
      );
      return { replyText: explanation, proposal };
    }

    return { replyText: explanation };
  }
}
