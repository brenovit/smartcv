import { AudioRecorder, type AudioVisualizerData } from "./audioRecorder";
import { SpeechSynthesizer } from "./speechSynthesizer";
import { TranscriptionService, WebSpeechRecognizer } from "./transcription";
import type { STTProvider, VoiceRecorderState, VoiceSettings } from "./types";

export class VoiceManager {
  private recorder = new AudioRecorder();
  private webSpeech = new WebSpeechRecognizer();
  private transcription = new TranscriptionService();
  private synthesizer = new SpeechSynthesizer();

  private defaultSettings: VoiceSettings = {
    sttProvider: "auto",
    whisperEndpoint: "http://localhost:11434/v1/audio/transcriptions",
    autoSubmit: true,
    autoSpeak: true,
    speechRate: 1.05,
    speechPitch: 1.0,
    selectedVoice: "",
    silenceTimeoutSeconds: 3, // 3 seconds default
    continuousListening: true, // Hands-free continuous loop
    enableVoiceCommands: true,
  };

  public settings: VoiceSettings;
  public state: VoiceRecorderState = "idle";
  public interimTranscript: string = "";
  public visualizerVolume: number = 0;
  public visualizerFrequencies: Uint8Array = new Uint8Array(32);
  public silenceSecondsRemaining: number | null = null;
  public lastError: string = "";

  private onStateChangeListeners: Array<(state: VoiceRecorderState) => void> = [];
  private onVisualizerListeners: Array<(data: AudioVisualizerData) => void> = [];
  private onInterimListeners: Array<(text: string) => void> = [];
  private onSilenceTriggerListeners: Array<() => void> = [];

  constructor() {
    this.settings = this.loadSettings();

    this.synthesizer.setListener((speaking) => {
      if (speaking) {
        this.setState("speaking");
      } else if (this.state === "speaking") {
        this.setState("idle");
      }
    });
  }

  public get isRecording(): boolean {
    return this.recorder.isRecording;
  }

  public get isSpeaking(): boolean {
    return this.synthesizer.isSpeaking;
  }

  public get isWebSpeechSupported(): boolean {
    return this.webSpeech.isSupported;
  }

  public subscribeState(callback: (state: VoiceRecorderState) => void): () => void {
    this.onStateChangeListeners.push(callback);
    return () => {
      this.onStateChangeListeners = this.onStateChangeListeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeVisualizer(callback: (data: AudioVisualizerData) => void): () => void {
    this.onVisualizerListeners.push(callback);
    return () => {
      this.onVisualizerListeners = this.onVisualizerListeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeInterim(callback: (text: string) => void): () => void {
    this.onInterimListeners.push(callback);
    return () => {
      this.onInterimListeners = this.onInterimListeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeSilenceTrigger(callback: () => void): () => void {
    this.onSilenceTriggerListeners.push(callback);
    return () => {
      this.onSilenceTriggerListeners = this.onSilenceTriggerListeners.filter((cb) => cb !== callback);
    };
  }

  public updateSettings(partial: Partial<VoiceSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.saveSettings();
  }

  /**
   * Start recording audio with silence detection
   */
  public async startRecording(): Promise<void> {
    if (this.recorder.isRecording) return;

    this.stopSpeaking();
    this.interimTranscript = "";
    this.lastError = "";
    this.silenceSecondsRemaining = null;
    this.setState("recording");

    // Start WebSpeech listener in parallel for real-time live preview of words
    if (this.webSpeech.isSupported) {
      this.webSpeech.start((text) => {
        this.interimTranscript = text;
        this.recorder.reportSpeechActivity();
        this.notifyInterim(text);
      });
    }

    const silenceTimeoutMs = (this.settings.silenceTimeoutSeconds || 3) * 1000;

    try {
      await this.recorder.start(
        (data) => {
          this.visualizerVolume = data.volume;
          this.visualizerFrequencies = data.frequencies;
          this.silenceSecondsRemaining = data.silenceSecondsRemaining;
          this.notifyVisualizer(data);
        },
        () => {
          // Triggered when silence timeout elapsed
          this.notifySilenceTrigger();
        },
        silenceTimeoutMs
      );
    } catch (err: any) {
      this.webSpeech.cancel();
      this.lastError = err?.message || "Failed to start microphone recording.";
      this.setState("error");
      throw err;
    }
  }

  /**
   * Stop recording, transcribe speech via Whisper or WebSpeech, and return final transcript
   */
  public async stopAndTranscribe(): Promise<string> {
    if (!this.recorder.isRecording) return "";

    this.setState("transcribing");
    this.silenceSecondsRemaining = null;

    let fallbackText = "";
    if (this.webSpeech.isListening) {
      fallbackText = this.webSpeech.stop();
    }

    try {
      const audioBlob = await this.recorder.stop();
      const result = await this.transcription.transcribeAudio(
        audioBlob,
        this.settings,
        fallbackText || this.interimTranscript
      );

      this.setState("idle");
      this.interimTranscript = "";
      return result.text;
    } catch (err: any) {
      this.lastError = err?.message || "Transcription failed.";
      this.setState("error");
      throw err;
    }
  }

  /**
   * Cancel recording without processing
   */
  public cancelRecording(): void {
    if (this.webSpeech.isListening) {
      this.webSpeech.cancel();
    }
    this.recorder.cancel();
    this.interimTranscript = "";
    this.silenceSecondsRemaining = null;
    this.setState("idle");
  }

  /**
   * Speak assistant reply
   */
  public async speakReply(text: string): Promise<void> {
    if (!this.settings.autoSpeak) return;
    await this.synthesizer.speak(text, {
      rate: this.settings.speechRate,
      pitch: this.settings.speechPitch,
      voiceName: this.settings.selectedVoice,
    });
  }

  public stopSpeaking(): void {
    this.synthesizer.stop();
  }

  public getVoices(): SpeechSynthesisVoice[] {
    return this.synthesizer.getAvailableVoices();
  }

  private setState(state: VoiceRecorderState): void {
    this.state = state;
    this.onStateChangeListeners.forEach((cb) => cb(state));
  }

  private notifyVisualizer(data: AudioVisualizerData): void {
    this.onVisualizerListeners.forEach((cb) => cb(data));
  }

  private notifyInterim(text: string): void {
    this.onInterimListeners.forEach((cb) => cb(text));
  }

  private notifySilenceTrigger(): void {
    this.onSilenceTriggerListeners.forEach((cb) => cb());
  }

  private loadSettings(): VoiceSettings {
    try {
      const saved = localStorage.getItem("smartcv_voice_settings");
      if (saved) {
        return { ...this.defaultSettings, ...JSON.parse(saved) };
      }
    } catch (_) {}
    return { ...this.defaultSettings };
  }

  private saveSettings(): void {
    try {
      localStorage.setItem("smartcv_voice_settings", JSON.stringify(this.settings));
    } catch (_) {}
  }
}
