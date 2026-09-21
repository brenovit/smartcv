import type { CopilotServerClient } from "../copilot";
import type { LLMServerStatus } from "../types";

const endpoint = "/api/ollama";

const requestJson = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${endpoint}${path}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Request failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as T;
};

export class ServerClientOllama implements CopilotServerClient {
  async chat(
    systemPrompt: string,
    userPrompt: string,
    model: string,
  ): Promise<string> {
    const payload = {
      model,
      stream: false,
      format: "json",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    };

    const res = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama API error: ${res.status} - ${errText}`);
    }

    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? "";
  }

  async checkStatus(): Promise<LLMServerStatus> {
    try {
      const data = await requestJson<{ models?: Array<{ name?: string; model?: string }> }>(
        "/api/tags",
      );

      const models = (data.models ?? []).map((model) => model.name || model.model || "");
      const availableModels = models.filter(Boolean);

      return {
        online: true,
        provider: "ollama",
        model: availableModels[0] ?? "",
        availableModels,
        endpoint,
      };
    } catch (error) {
      console.error("Error checking Ollama status:", error);
      return { online: false };
    }
  }
}
