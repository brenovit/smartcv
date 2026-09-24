import type { STTProvider, TranscriptionResult, VoiceSettings } from "./types";

export class TranscriptionService {
  /**
   * Transcribe an audio recording using local Whisper API or Web Speech Recognition
   */
  public async transcribeAudio(
    audioBlob: Blob,
    settings: VoiceSettings,
    fallbackText?: string,
  ): Promise<TranscriptionResult> {
    const startTime = Date.now();

    // If Web Speech API already captured the text in real-time and provider is web-speech or auto fallback
    if (settings.sttProvider === "web-speech" && fallbackText && fallbackText.trim()) {
      return {
        text: fallbackText.trim(),
        source: "web-speech",
        durationMs: Date.now() - startTime,
      };
    }

    // Try Local Whisper API first if provider is local-whisper or auto
    if (settings.sttProvider === "local-whisper" || settings.sttProvider === "auto") {
      try {
        const result = await this.transcribeWithWhisperEndpoint(audioBlob, settings.whisperEndpoint);
        if (result && result.trim()) {
          return {
            text: result.trim(),
            source: "whisper",
            durationMs: Date.now() - startTime,
          };
        }
      } catch (whisperError) {
        console.warn("Whisper API transcription failed or unavailable:", whisperError);
        
        // If provider was auto and we have fallbackText from WebSpeech, use it!
        if (settings.sttProvider === "auto" && fallbackText && fallbackText.trim()) {
          return {
            text: fallbackText.trim(),
            source: "web-speech",
            durationMs: Date.now() - startTime,
          };
        }

        if (settings.sttProvider === "local-whisper") {
          throw new Error(
            `Local Whisper server at ${settings.whisperEndpoint} failed: ${(whisperError as Error)?.message || "Server unreachable"}. Check if your local Whisper or Ollama instance is running.`
          );
        }
      }
    }

    // If we have fallback text from WebSpeech, return it
    if (fallbackText && fallbackText.trim()) {
      return {
        text: fallbackText.trim(),
        source: "web-speech",
        durationMs: Date.now() - startTime,
      };
    }

    // Return empty transcript cleanly if no speech was detected
    return {
      text: "",
      source: "web-speech",
      durationMs: Date.now() - startTime,
    };
  }

  /**
   * Post audio Blob to local Whisper endpoint (OpenAI audio transcriptions compatible)
   */
  private async transcribeWithWhisperEndpoint(
    audioBlob: Blob,
    endpointUrl: string
  ): Promise<string> {
    // Normalise endpoint URL
    let url = endpointUrl.trim();
    if (!url) {
      url = "http://localhost:11434/v1/audio/transcriptions";
    }
    if (!url.endsWith("/audio/transcriptions") && !url.includes("transcription")) {
      url = url.replace(/\/+$/, "") + "/v1/audio/transcriptions";
    }

    const formData = new FormData();
    const filename = audioBlob.type.includes("wav") ? "audio.wav" : "audio.webm";
    formData.append("file", audioBlob, filename);
    formData.append("model", "whisper-1");
    formData.append("temperature", "0.0");
    formData.append("response_format", "json");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

    try {
      const response = await fetch(url, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorBody || response.statusText}`);
      }

      const json = await response.json();
      return json.text || json.transcript || "";
    } catch (err: any) {
      clearTimeout(timeoutId);
      throw err;
    }
  }
}

/**
 * Realtime Web Speech Recognition listener (for instant streaming fallback and activity tracking)
 */
export class WebSpeechRecognizer {
  private recognition: any = null;
  private isListeningState: boolean = false;
  private accumulatedText: string = "";
  private onInterimCallback: ((text: string) => void) | null = null;
  private onActivityCallback: (() => void) | null = null;

  public get isSupported(): boolean {
    return typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  }

  public get isListening(): boolean {
    return this.isListeningState;
  }

  public start(onInterim?: (text: string) => void, onActivity?: () => void): void {
    if (!this.isSupported) return;

    this.accumulatedText = "";
    this.onInterimCallback = onInterim || null;
    this.onActivityCallback = onActivity || null;
    this.isListeningState = true;

    this.initRecognition();
  }

  private initRecognition(): void {
    if (!this.isSupported || !this.isListeningState) return;

    try {
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = navigator.language || "en-US";

      this.recognition.onresult = (event: any) => {
        let finalStr = "";
        let interimStr = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalStr += event.results[i][0].transcript;
          } else {
            interimStr += event.results[i][0].transcript;
          }
        }

        if (finalStr) {
          this.accumulatedText += (this.accumulatedText ? " " : "") + finalStr;
        }

        const current = (this.accumulatedText + " " + interimStr).trim();
        if (this.onActivityCallback) {
          this.onActivityCallback();
        }
        if (this.onInterimCallback) {
          this.onInterimCallback(current);
        }
      };

      this.recognition.onerror = (e: any) => {
        if (e.error !== "no-speech") {
          console.warn("WebSpeech recognition error:", e);
        }
      };

      this.recognition.onend = () => {
        // If still in listening state (e.g. browser timed out after quiet period), auto-restart
        if (this.isListeningState) {
          try {
            this.recognition.start();
          } catch (_) {}
        }
      };

      this.recognition.start();
    } catch (e) {
      console.warn("Could not start WebSpeech recognition:", e);
    }
  }

  public stop(): string {
    this.isListeningState = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (_) {}
    }
    const text = this.accumulatedText.trim();
    this.accumulatedText = "";
    return text;
  }

  public cancel(): void {
    this.isListeningState = false;
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch (_) {}
    }
    this.accumulatedText = "";
  }
}
