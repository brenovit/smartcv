declare module "node-record-lpcm16" {
  interface RecordOptions {
    sampleRate?: number;
    threshold?: number;
    thresholdStart?: number;
    thresholdEnd?: number;
    silence?: string;
    verbose?: boolean;
    recordProgram?: string;
    device?: string;
  }
  interface Recording {
    stream(): any;
    stop(): void;
    pause(): void;
    resume(): void;
  }
  export function record(options?: RecordOptions): Recording;
}

declare module "say" {
  export function speak(text: string, voice?: string, speed?: number, callback?: (err?: any) => void): void;
  export function stop(): void;
}
