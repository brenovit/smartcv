<script lang="ts">
  interface Props {
    onVoiceRecord: () => void;
    onSendPrompt: (prompt: string) => void;
  }

  let { onVoiceRecord, onSendPrompt }: Props = $props();

  let promptText = $state("");

  function submitPrompt() {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    onSendPrompt(trimmed);
    promptText = "";
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      submitPrompt();
    }
  }
</script>

<footer class="bottom-dock">
  <button
    class="mic-btn"
    onclick={onVoiceRecord}
    title="Voice Journal (Phase 4)"
  >
    <span class="mic-icon">🎙️</span>
  </button>
  <div class="prompt-input-wrapper">
    <input
      type="text"
      bind:value={promptText}
      onkeydown={handleKeydown}
      placeholder="Ask AI Copilot to refine experience with STAR formula or update skills... (Phase 3)"
      autocomplete="off"
    />
    <button
      class="send-btn"
      onclick={submitPrompt}
      title="Send instruction"
    >
      <span>Send</span>
    </button>
  </div>
</footer>
