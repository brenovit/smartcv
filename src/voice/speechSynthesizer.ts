export class SpeechSynthesizer {
  private isSpeakingState: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private onStateChange: ((speaking: boolean) => void) | null = null;

  public get isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  public get isSpeaking(): boolean {
    return this.isSpeakingState;
  }

  public setListener(listener: (speaking: boolean) => void): void {
    this.onStateChange = listener;
  }

  /**
   * Cleans text to be spoken naturally:
   * - Strips markdown bolding, bullets, code blocks, JSON diffs
   * - Limits to max 2 conversational sentences as per AGENTS.md guidelines
   */
  public cleanTextForSpeech(text: string): string {
    if (!text) return "";

    let clean = text;

    // Remove JSON or code blocks
    clean = clean.replace(/```[\s\S]*?```/g, "");
    clean = clean.replace(/`([^`]+)`/g, "$1");

    // Remove AsciiDoc / Markdown headings and bullet symbols
    clean = clean.replace(/^[=#*-]+\s+/gm, "");

    // Remove bold/italic markers
    clean = clean.replace(/[*_~]+/g, "");

    // Remove emojis/symbols that don't speak well
    clean = clean.replace(/[✨🎯⚡✍️🎨❌✓●○⚠️🎙️]/g, "");

    // Remove excessive whitespace and newlines
    clean = clean.replace(/\s+/g, " ").trim();

    // Extract first 1-2 sentences for concise audio playback
    const sentenceMatches = clean.match(/[^.!?]+[.!?]+(\s|$)/g);
    if (sentenceMatches && sentenceMatches.length > 0) {
      clean = sentenceMatches.slice(0, 2).join(" ").trim();
    }

    return clean;
  }

  /**
   * Speak a text string using browser SpeechSynthesis
   */
  public speak(
    text: string,
    options: {
      rate?: number;
      pitch?: number;
      voiceName?: string;
    } = {}
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!this.isSupported) {
        resolve();
        return;
      }

      const spokenText = this.cleanTextForSpeech(text);
      if (!spokenText) {
        resolve();
        return;
      }

      this.stop();

      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = options.rate || 1.05; // slightly faster for snappy conversational feel
      utterance.pitch = options.pitch || 1.0;

      // Select voice if available
      const voices = window.speechSynthesis.getVoices();
      if (options.voiceName) {
        const matchingVoice = voices.find((v) => v.name === options.voiceName);
        if (matchingVoice) utterance.voice = matchingVoice;
      } else {
        // Prefer natural English voices
        const naturalVoice = voices.find(
          (v) => (v.name.includes("Natural") || v.name.includes("Samantha") || v.name.includes("Daniel") || v.name.includes("Google")) && v.lang.startsWith("en")
        );
        if (naturalVoice) utterance.voice = naturalVoice;
      }

      utterance.onstart = () => {
        this.isSpeakingState = true;
        this.onStateChange?.(true);
      };

      utterance.onend = () => {
        this.isSpeakingState = false;
        this.currentUtterance = null;
        this.onStateChange?.(false);
        resolve();
      };

      utterance.onerror = (e) => {
        console.warn("SpeechSynthesis error:", e);
        this.isSpeakingState = false;
        this.currentUtterance = null;
        this.onStateChange?.(false);
        resolve();
      };

      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * Stop current speech playback
   */
  public stop(): void {
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    this.isSpeakingState = false;
    this.currentUtterance = null;
    this.onStateChange?.(false);
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported) return [];
    return window.speechSynthesis.getVoices();
  }
}
