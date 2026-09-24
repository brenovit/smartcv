<script lang="ts">
  import { onMount, onDestroy } from "svelte";

  interface Props {
    isRecording: boolean;
    isTranscribing: boolean;
    volume: number;
    frequencies: Uint8Array;
    interimText: string;
    silenceSecondsRemaining: number | null;
    onStop: () => void;
    onCancel: () => void;
  }

  let {
    isRecording,
    isTranscribing,
    volume,
    frequencies,
    interimText,
    silenceSecondsRemaining,
    onStop,
    onCancel,
  }: Props = $props();

  let elapsedSeconds = $state(0);
  let timerInterval: ReturnType<typeof setInterval> | null = null;

  $effect(() => {
    if (isRecording) {
      elapsedSeconds = 0;
      if (timerInterval) clearInterval(timerInterval);
      timerInterval = setInterval(() => {
        elapsedSeconds += 1;
      }, 1000);
    } else {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }
  });

  onDestroy(() => {
    if (timerInterval) clearInterval(timerInterval);
  });

  let formattedTime = $derived.by(() => {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  });

  // Calculate 14 equalizer bars from frequency array
  let barHeights = $derived.by(() => {
    const bars: number[] = [];
    const count = 14;
    const step = Math.max(1, Math.floor(frequencies.length / count));
    for (let i = 0; i < count; i++) {
      const idx = Math.min(i * step, frequencies.length - 1);
      const val = frequencies[idx] || 0;
      // Height in px between 4px and 28px
      const height = Math.max(4, Math.min(28, (val / 255) * 28 + volume * 10));
      bars.push(height);
    }
    return bars;
  });
</script>

<div class="voice-bar-container">
  <div class="voice-status-group">
    <div class="recording-pulse" class:transcribing={isTranscribing} class:silent={silenceSecondsRemaining !== null}>
      <span class="pulse-ring"></span>
      <span class="pulse-dot"></span>
    </div>

    <div class="timer-badge">
      {#if isTranscribing}
        <span class="transcribing-label">⚡ Whisper transcribing...</span>
      {:else if silenceSecondsRemaining !== null}
        <span class="silence-countdown-label">
          ⏳ Auto-sending in {silenceSecondsRemaining}s...
        </span>
      {:else}
        <span class="timer-text">{formattedTime}</span>
        <span class="live-label">LISTENING</span>
      {/if}
    </div>
  </div>

  <!-- Realtime animated waveform equalizer -->
  <div class="waveform-visualizer">
    {#each barHeights as barHeight, i (i)}
      <div
        class="wave-bar"
        class:dimmed={silenceSecondsRemaining !== null}
        style="height: {isTranscribing ? 12 : barHeight}px"
      ></div>
    {/each}
  </div>

  <!-- Realtime interim transcript preview if available -->
  <div class="interim-preview">
    {#if interimText}
      <span class="interim-quote">"{interimText}"</span>
    {:else if isTranscribing}
      <span class="interim-hint">Converting speech to resume instructions...</span>
    {:else}
      <span class="interim-hint">Speak your resume changes or say "Accept" / "Reject"...</span>
    {/if}
  </div>

  <!-- Action buttons -->
  <div class="voice-actions">
    {#if !isTranscribing}
      <button class="btn-voice-stop" onclick={onStop} title="Complete recording and send">
        ✓ Done
      </button>
      <button class="btn-voice-cancel" onclick={onCancel} title="Cancel recording">
        ✕
      </button>
    {:else}
      <div class="spinner"></div>
    {/if}
  </div>
</div>

<style>
  .voice-bar-container {
    display: flex;
    align-items: center;
    gap: 14px;
    background: rgba(15, 23, 42, 0.95);
    border: 1px solid rgba(99, 102, 241, 0.4);
    box-shadow: 0 0 16px rgba(99, 102, 241, 0.2);
    border-radius: 8px;
    padding: 6px 14px;
    flex: 1;
    min-height: 42px;
    animation: voiceBarAppear 0.2s ease-out;
  }

  @keyframes voiceBarAppear {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .voice-status-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .recording-pulse {
    position: relative;
    width: 12px;
    height: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pulse-dot {
    width: 8px;
    height: 8px;
    background: #ef4444;
    border-radius: 50%;
    z-index: 2;
  }

  .recording-pulse.transcribing .pulse-dot {
    background: #f59e0b;
  }

  .recording-pulse.silent .pulse-dot {
    background: #10b981;
  }

  .pulse-ring {
    position: absolute;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: rgba(239, 68, 68, 0.4);
    animation: pulseRing 1.4s infinite cubic-bezier(0.215, 0.61, 0.355, 1);
  }

  .recording-pulse.transcribing .pulse-ring {
    background: rgba(245, 158, 11, 0.4);
  }

  .recording-pulse.silent .pulse-ring {
    background: rgba(16, 185, 129, 0.4);
  }

  @keyframes pulseRing {
    0% {
      transform: scale(0.6);
      opacity: 0.8;
    }
    100% {
      transform: scale(1.6);
      opacity: 0;
    }
  }

  .timer-badge {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
  }

  .timer-text {
    font-family: monospace;
    color: #f9fafb;
    font-size: 13px;
  }

  .live-label {
    font-size: 10px;
    letter-spacing: 0.06em;
    color: #ef4444;
    font-weight: 700;
  }

  .transcribing-label {
    color: #f59e0b;
    font-size: 12px;
  }

  .silence-countdown-label {
    color: #34d399;
    font-size: 12px;
    font-weight: 600;
    animation: blinkCountdown 0.8s infinite alternate;
  }

  @keyframes blinkCountdown {
    from { opacity: 0.8; }
    to { opacity: 1; }
  }

  .waveform-visualizer {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 28px;
    padding: 0 4px;
    flex-shrink: 0;
  }

  .wave-bar {
    width: 3px;
    background: linear-gradient(to top, #6366f1, #a855f7);
    border-radius: 3px;
    transition: height 0.08s ease-out;
  }

  .wave-bar.dimmed {
    opacity: 0.4;
  }

  .interim-preview {
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 12.5px;
  }

  .interim-quote {
    color: #f9fafb;
    font-style: italic;
  }

  .interim-hint {
    color: #9ca3af;
  }

  .voice-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .btn-voice-stop {
    background: #10b981;
    border: none;
    color: #fff;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
  }

  .btn-voice-stop:hover {
    background: #059669;
  }

  .btn-voice-cancel {
    background: transparent;
    border: 1px solid #4b5563;
    color: #9ca3af;
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 11.5px;
    cursor: pointer;
  }

  .btn-voice-cancel:hover {
    color: #ef4444;
    border-color: #ef4444;
  }

  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(245, 158, 11, 0.3);
    border-top-color: #f59e0b;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
