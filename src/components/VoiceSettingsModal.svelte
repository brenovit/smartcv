<script lang="ts">
  import type { VoiceSettings } from "../voice/types";

  interface Props {
    isOpen: boolean;
    settings: VoiceSettings;
    availableVoices: SpeechSynthesisVoice[];
    onClose: () => void;
    onSave: (newSettings: VoiceSettings) => void;
  }

  let { isOpen, settings, availableVoices, onClose, onSave }: Props = $props();

  let draftSettings = $state<VoiceSettings>({ ...settings });

  // Update draft whenever modal opens
  $effect(() => {
    if (isOpen) {
      draftSettings = { ...settings };
    }
  });

  function handleSave() {
    onSave(draftSettings);
    onClose();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && isOpen) {
      onClose();
    }
  }

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      },
    };
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" use:portal onclick={onClose} role="presentation">
    <div
      class="modal-card"
      onclick={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-settings-title"
      tabindex="-1"
    >
      <div class="modal-header">
        <div class="modal-title-group">
          <span class="modal-icon">🎙️</span>
          <h3 id="voice-settings-title">Voice, Whisper & Hands-Free Settings</h3>
        </div>
        <button class="modal-close-btn" onclick={onClose} title="Close" aria-label="Close modal">✕</button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label for="silence-timeout">
            Auto-Send Silence Timeout ({draftSettings.silenceTimeoutSeconds || 3}s)
          </label>
          <div class="range-with-badges">
            <input
              id="silence-timeout"
              type="range"
              min="1"
              max="5"
              step="1"
              bind:value={draftSettings.silenceTimeoutSeconds}
            />
            <div class="range-labels">
              <span>1s (Snappy)</span>
              <span>3s (Default)</span>
              <span>5s (Relaxed)</span>
            </div>
          </div>
          <span class="form-hint">
            When you stop talking for this duration, your voice instruction is automatically finalized and sent.
          </span>
        </div>

        <div class="form-row-checkbox">
          <label class="checkbox-container">
            <input type="checkbox" bind:checked={draftSettings.continuousListening} />
            <span class="checkbox-label">
              <strong>Continuous Hands-Free Mic Mode</strong>
              <small>Microphone stays active so you can converse naturally and say "accept", "reject", or new changes</small>
            </span>
          </label>
        </div>

        <div class="form-row-checkbox">
          <label class="checkbox-container">
            <input type="checkbox" bind:checked={draftSettings.enableVoiceCommands} />
            <span class="checkbox-label">
              <strong>Voice Actions ("Accept" / "Reject" / "Change")</strong>
              <small>Automatically applies or discards diff proposals when you say "accept", "apply", "reject", or "discard"</small>
            </span>
          </label>
        </div>

        <div class="form-group">
          <label for="stt-provider">Speech-to-Text (STT) Engine</label>
          <select id="stt-provider" bind:value={draftSettings.sttProvider}>
            <option value="auto">Auto (Whisper local + WebSpeech fallback)</option>
            <option value="local-whisper">Local Whisper API Endpoint (Ollama / whisper.cpp)</option>
            <option value="web-speech">Browser Web Speech Recognition (Zero-setup)</option>
          </select>
          <span class="form-hint">
            Auto tries your local Whisper server first and seamlessly falls back to real-time browser speech recognition.
          </span>
        </div>

        {#if draftSettings.sttProvider !== "web-speech"}
          <div class="form-group">
            <label for="whisper-endpoint">Local Whisper Endpoint URL</label>
            <input
              id="whisper-endpoint"
              type="text"
              bind:value={draftSettings.whisperEndpoint}
              placeholder="http://localhost:11434/v1/audio/transcriptions"
            />
            <span class="form-hint">
              Compatible with Ollama, LM Studio, Faster-Whisper, or local OpenAI-compatible endpoints.
            </span>
          </div>
        {/if}

        <div class="form-row-checkbox">
          <label class="checkbox-container">
            <input type="checkbox" bind:checked={draftSettings.autoSubmit} />
            <span class="checkbox-label">
              <strong>Auto-send transcribed voice commands</strong>
              <small>Instantly triggers Copilot mutations hands-free when recording finishes</small>
            </span>
          </label>
        </div>

        <div class="form-row-checkbox">
          <label class="checkbox-container">
            <input type="checkbox" bind:checked={draftSettings.autoSpeak} />
            <span class="checkbox-label">
              <strong>Speak Copilot replies aloud (TTS)</strong>
              <small>Plays concise 1-2 sentence executive feedback through voice synthesis</small>
            </span>
          </label>
        </div>

        {#if draftSettings.autoSpeak}
          <div class="form-group">
            <label for="tts-voice">Assistant Voice</label>
            <select id="tts-voice" bind:value={draftSettings.selectedVoice}>
              <option value="">Default System Voice</option>
              {#each availableVoices as voice}
                <option value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              {/each}
            </select>
          </div>

          <div class="form-group">
            <label for="speech-rate">Speech Speed ({draftSettings.speechRate}x)</label>
            <input
              id="speech-rate"
              type="range"
              min="0.8"
              max="1.4"
              step="0.05"
              bind:value={draftSettings.speechRate}
            />
          </div>
        {/if}
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" onclick={onClose}>Cancel</button>
        <button class="btn btn-primary" onclick={handleSave}>Save Voice Settings</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(6px);
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .modal-card {
    background: #111827;
    border: 1px solid #374151;
    border-radius: 12px;
    width: 100%;
    max-width: 520px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: modalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  @keyframes modalPop {
    from {
      transform: scale(0.95);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    background: #1f2937;
    border-bottom: 1px solid #374151;
  }

  .modal-title-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .modal-icon {
    font-size: 20px;
  }

  .modal-title-group h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: #f9fafb;
  }

  .modal-close-btn {
    background: transparent;
    border: none;
    color: #9ca3af;
    font-size: 16px;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
  }

  .modal-close-btn:hover {
    color: #f9fafb;
    background: rgba(255, 255, 255, 0.1);
  }

  .modal-body {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-height: 70vh;
    overflow-y: auto;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .form-group label {
    font-size: 12.5px;
    font-weight: 600;
    color: #d1d5db;
  }

  .range-with-badges {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .range-labels {
    display: flex;
    justify-content: space-between;
    font-size: 10.5px;
    color: #9ca3af;
  }

  .form-group input[type="text"],
  .form-group select {
    background: #1e293b;
    border: 1px solid #374151;
    border-radius: 6px;
    padding: 8px 12px;
    color: #f9fafb;
    font-size: 13px;
    outline: none;
  }

  .form-group input[type="text"]:focus,
  .form-group select:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.25);
  }

  .form-hint {
    font-size: 11px;
    color: #9ca3af;
    line-height: 1.4;
  }

  .form-row-checkbox {
    background: rgba(30, 41, 59, 0.5);
    border: 1px solid #374151;
    border-radius: 8px;
    padding: 12px;
  }

  .checkbox-container {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    cursor: pointer;
  }

  .checkbox-container input[type="checkbox"] {
    margin-top: 3px;
    accent-color: #6366f1;
    width: 16px;
    height: 16px;
    cursor: pointer;
  }

  .checkbox-label {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .checkbox-label strong {
    font-size: 13px;
    color: #f9fafb;
  }

  .checkbox-label small {
    font-size: 11.5px;
    color: #9ca3af;
  }

  .modal-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 20px;
    background: #1f2937;
    border-top: 1px solid #374151;
  }
</style>
