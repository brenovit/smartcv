import type { CopilotServerClient } from "../copilot";
import type { LLMServerStatus } from "../types";

const endpoint = "/api/lmstudio";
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

export class ServerClientLMStudio implements CopilotServerClient {
  async chat(
    systemPrompt: string,
    userPrompt: string,
    model: string,
  ): Promise<string> {
    const payload = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.2,
    };

    const res = await fetch(`${endpoint}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`LM Studio API error: ${res.status} - ${errText}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    return data.choices?.[0]?.message?.content ?? "";
  }

  async checkStatus(): Promise<LLMServerStatus> {
    try {
      const data = await requestJson<{ data?: Array<{ id?: string }> }>(
        "/v1/models",
      );
      const models = (data.data ?? []).map((model) => model.id ?? "");
      const availableModels = models.filter(Boolean);

      return {
        online: true,
        provider: "lmstudio",
        model: availableModels[0] ?? "",
        availableModels,
        endpoint,
      };
    } catch (error) {
      console.error("Error checking LM Studio status:", error);
      return { online: false };
    }
  }
}
