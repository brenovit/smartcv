import type { DiffProposal, FileTarget, LLMServerStatus } from "./types";
import {
  createDiffProposal,
  modifyStyleRule,
  updateDocumentSection,
} from "./mutations";
import { ServerClientLMStudio } from "./server/lmstudio";
import { ServerClientOllama } from "./server/ollama";

export interface CopilotConfig {
  endpoint: string;
  activeModel: string;
}

export interface CopilotServerClient {
  checkStatus(): Promise<LLMServerStatus>;
  chat(
    systemPrompt: string,
    userPrompt: string,
    model: string,
  ): Promise<string>;
}

export class CopilotClient {
  private readonly serverClients: CopilotServerClient[] = [
    new ServerClientOllama(),
    new ServerClientLMStudio(),
  ];

  async getLlmClient(): Promise<CopilotServerClient> {
    for (const client of this.serverClients) {
      const status = await client.checkStatus();
      if (status.online) {
        return client;
      }
    }

    throw new Error(
      "No local LLM server detected on Ollama (11434) or LM Studio (1234).",
    );
  }

  /**
   * Check connection to Ollama and LM Studio endpoints
   */
  public async checkStatus(): Promise<LLMServerStatus> {
    try {
      const client = await this.getLlmClient();
      return await client.checkStatus();
    } catch (error) {
      console.error("Error checking LLM server status:", error);
      return {
        online: false,
        provider: "none",
        model: "",
        availableModels: [],
        endpoint: "",
        error:
          "No local LLM server detected on Ollama (11434) or LM Studio (1234).",
      };
    }
  }

  /**
   * Send instruction to local LLM with current file context and parse tools/mutations
   */
  public async executeMutation(
    userPrompt: string,
    currentAdoc: string,
    currentCss: string,
    onProgress?: (chunk: string) => void,
  ): Promise<{ replyText: string; proposal?: DiffProposal }> {
    const status: LLMServerStatus = await this.checkStatus();
    if (!status.online) {
      throw new Error(
        "Local LLM Server is unavailable. Please ensure Ollama or LM Studio is running locally.",
      );
    }

    const systemPrompt = `You are SmartCV Copilot, your mission is to polish resumes and stylesheets for maximum impact. You will receive the current content of a resume (cv.adoc) and a stylesheet (styles.css). Your task is to analyze the content, identify areas for improvement, and propose changes that enhance clarity, professionalism, and visual appeal.:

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

    const llmClient = await this.getLlmClient();
    const responseText = await llmClient.chat(
      systemPrompt,
      userPrompt,
      status.model || "llama2",
    );

    onProgress?.(responseText);

    // Parse JSON output from model
    return this.parseModelOutput(responseText, currentAdoc, currentCss);
  }

  private parseModelOutput(
    rawText: string,
    currentAdoc: string,
    currentCss: string,
  ): { replyText: string; proposal?: DiffProposal } {
    let clean = rawText.trim();
    // Strip markdown code block if model wrapped JSON
    if (clean.startsWith("```json")) {
      clean = clean
        .replace(/^```json\s*/, "")
        .replace(/```$/, "")
        .trim();
    } else if (clean.startsWith("```")) {
      clean = clean
        .replace(/^```\s*/, "")
        .replace(/```$/, "")
        .trim();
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
        selector,
      );
      return { replyText: explanation, proposal };
    }

    if (
      tool === "updateDocumentSection" &&
      parsed.sectionTitle &&
      parsed.newContent
    ) {
      const result = updateDocumentSection(
        currentAdoc,
        parsed.sectionTitle,
        parsed.newContent,
      );
      if (result.success && result.originalSection) {
        const proposal = createDiffProposal(
          "adoc",
          result.originalSection,
          result.replacedSection,
          explanation,
          parsed.sectionTitle,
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
        parsed.sectionTitle || "Full Document Update",
      );
      return { replyText: explanation, proposal };
    }

    return { replyText: explanation };
  }
}
