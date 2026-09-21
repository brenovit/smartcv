export type FileTarget = "adoc" | "css";

export interface DiffLine {
  type: "add" | "delete" | "normal";
  content: string;
  lineNumber?: number;
}

export interface DiffProposal {
  id: string;
  targetFile: FileTarget;
  sectionTitle?: string;
  originalText: string;
  replacementText: string;
  explanation: string;
  diffLines: DiffLine[];
  applied: boolean;
  rejected: boolean;
  timestamp: number;
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  proposal?: DiffProposal;
  isStreaming?: boolean;
}

export interface LLMServerStatus {
  online: boolean;
  provider?: "ollama" | "lmstudio" | "none";
  model?: string;
  availableModels?: string[];
  endpoint?: string;
  error?: string;
}

export interface MutationToolResult {
  success: boolean;
  message: string;
  proposal?: DiffProposal;
}
