export type VoiceRecorderState = "idle" | "listening" | "recording" | "transcribing" | "speaking" | "error";

export type STTProvider = "auto" | "local-whisper" | "web-speech";

export interface VoiceSettings {
  sttProvider: STTProvider;
  whisperEndpoint: string;
  autoSubmit: boolean;
  autoSpeak: boolean;
  speechRate: number;
  speechPitch: number;
  selectedVoice: string;
  silenceTimeoutSeconds: number; // 1 to 5 seconds, default 3
  continuousListening: boolean;  // Keeps mic active for hands-free workflow
  enableVoiceCommands: boolean;  // Recognizes "accept", "reject", "change..."
}

export interface TranscriptionResult {
  text: string;
  source: "whisper" | "web-speech";
  confidence?: number;
  durationMs?: number;
}

export type VoiceCommandType = "accept" | "reject" | "save_version" | "open_history" | "mutation";

export interface ParsedVoiceCommand {
  type: VoiceCommandType;
  rawText: string;
  promptText?: string;
}
