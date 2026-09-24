import { encodeWav, resampleAudioBuffer } from "./wavEncoder";

export interface AudioVisualizerData {
  volume: number; // 0 to 1
  frequencies: Uint8Array;
  isSilent: boolean;
  silenceSecondsRemaining: number | null;
}

export type VisualizerCallback = (data: AudioVisualizerData) => void;
export type SilenceTimeoutCallback = () => void;

export class AudioRecorder {
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private animationFrameId: number | null = null;
  private onVisualizerData: VisualizerCallback | null = null;
  private onSilenceTimeoutCallback: SilenceTimeoutCallback | null = null;
  private isRecordingState: boolean = false;
  private startTime: number = 0;

  // Silence / VAD State
  private silenceTimeoutMs: number = 3000;
  private hasDetectedSpeech: boolean = false;
  private silenceStartTime: number | null = null;
  private speechVolumeThreshold: number = 0.04;
  private silenceVolumeThreshold: number = 0.03;

  public get isRecording(): boolean {
    return this.isRecordingState;
  }

  public get recordingDurationMs(): number {
    if (!this.isRecordingState || this.startTime === 0) return 0;
    return Date.now() - this.startTime;
  }

  /**
   * Start recording audio from user microphone with real-time analysis & silence timeout
   */
  public async start(
    onVisualizer?: VisualizerCallback,
    onSilenceTimeout?: SilenceTimeoutCallback,
    silenceTimeoutMs: number = 3000
  ): Promise<void> {
    if (this.isRecordingState) return;

    this.onVisualizerData = onVisualizer || null;
    this.onSilenceTimeoutCallback = onSilenceTimeout || null;
    this.silenceTimeoutMs = silenceTimeoutMs;
    this.hasDetectedSpeech = false;
    this.silenceStartTime = null;
    this.audioChunks = [];

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Set up Web Audio API Analyser for real-time sound levels
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioCtx();
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.8;
      this.sourceNode.connect(this.analyser);

      // Set up MediaRecorder
      let mimeType = "audio/webm;codecs=opus";
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/ogg";
      }

      try {
        this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType });
      } catch (_) {
        this.mediaRecorder = new MediaRecorder(this.mediaStream);
      }

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.start(100); // chunk every 100ms
      this.isRecordingState = true;
      this.startTime = Date.now();

      // Start visualization and VAD loop
      this.startVisualizerLoop();
    } catch (err: any) {
      this.cleanup();
      throw new Error(`Microphone access error: ${err?.message || "Failed to access microphone."}`);
    }
  }

  /**
   * Reset the silence timer (e.g. when WebSpeech receives a new word)
   */
  public reportSpeechActivity(): void {
    this.hasDetectedSpeech = true;
    this.silenceStartTime = null;
  }

  /**
   * Stop recording and return a 16kHz mono WAV Blob (or raw Blob)
   */
  public async stop(): Promise<Blob> {
    if (!this.isRecordingState) {
      throw new Error("Recorder is not active.");
    }

    return new Promise<Blob>((resolve, reject) => {
      if (!this.mediaRecorder) {
        this.cleanup();
        reject(new Error("MediaRecorder not initialized"));
        return;
      }

      this.mediaRecorder.onstop = async () => {
        try {
          const rawBlob = new Blob(this.audioChunks, {
            type: this.mediaRecorder?.mimeType || "audio/webm",
          });

          // Convert raw audio blob to 16kHz mono WAV for maximum Whisper compatibility
          const wavBlob = await this.convertToWav(rawBlob);
          this.cleanup();
          resolve(wavBlob);
        } catch (err) {
          console.warn("WAV conversion fallback to raw blob:", err);
          const rawBlob = new Blob(this.audioChunks, {
            type: this.mediaRecorder?.mimeType || "audio/webm",
          });
          this.cleanup();
          resolve(rawBlob);
        }
      };

      this.mediaRecorder.stop();
      this.isRecordingState = false;
    });
  }

  /**
   * Cancel and discard current recording
   */
  public cancel(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
    }
    this.cleanup();
  }

  private async convertToWav(blob: Blob): Promise<Blob> {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const tempCtx = new AudioCtx();
    const decodedAudio = await tempCtx.decodeAudioData(arrayBuffer);
    const resampledFloat32 = resampleAudioBuffer(decodedAudio, 16000);
    tempCtx.close();
    return encodeWav(resampledFloat32, 16000);
  }

  private startVisualizerLoop(): void {
    if (!this.analyser) return;

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const checkLevel = () => {
      if (!this.isRecordingState || !this.analyser) return;

      this.analyser.getByteFrequencyData(dataArray);

      // Compute volume RMS / average
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      const normalizedVolume = Math.min(1, avg / 128);

      // Voice Activity Detection (VAD) & Silence Logic
      let isSilent = true;
      let silenceSecondsRemaining: number | null = null;
      const now = Date.now();

      if (normalizedVolume >= this.speechVolumeThreshold) {
        // User is currently speaking
        this.hasDetectedSpeech = true;
        this.silenceStartTime = null;
        isSilent = false;
      } else if (this.hasDetectedSpeech && normalizedVolume <= this.silenceVolumeThreshold) {
        // Silence detected after speech
        isSilent = true;
        if (this.silenceStartTime === null) {
          this.silenceStartTime = now;
        }

        const elapsedSilence = now - this.silenceStartTime;
        const remainingMs = Math.max(0, this.silenceTimeoutMs - elapsedSilence);
        silenceSecondsRemaining = Math.ceil(remainingMs / 1000);

        // Check if silence timeout reached
        if (elapsedSilence >= this.silenceTimeoutMs) {
          this.silenceStartTime = null;
          if (this.onSilenceTimeoutCallback) {
            this.onSilenceTimeoutCallback();
            return;
          }
        }
      }

      if (this.onVisualizerData) {
        this.onVisualizerData({
          volume: normalizedVolume,
          frequencies: dataArray,
          isSilent,
          silenceSecondsRemaining,
        });
      }

      this.animationFrameId = requestAnimationFrame(checkLevel);
    };

    this.animationFrameId = requestAnimationFrame(checkLevel);
  }

  private cleanup(): void {
    this.isRecordingState = false;
    this.startTime = 0;
    this.silenceStartTime = null;
    this.hasDetectedSpeech = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    this.mediaRecorder = null;
    this.audioChunks = [];
  }
}
