<script lang="ts">
  import type { AgentMessage, DiffProposal, LLMServerStatus } from "../agent/types";
  import type { VoiceRecorderState, VoiceSettings } from "../voice/types";
  import VoiceVisualizerBar from "./VoiceVisualizerBar.svelte";
  import VoiceSettingsModal from "./VoiceSettingsModal.svelte";

  interface Props {
    serverStatus: LLMServerStatus;
    messages: AgentMessage[];
    isGenerating: boolean;
    voiceState: VoiceRecorderState;
    voiceVolume: number;
    voiceFrequencies: Uint8Array;
    interimTranscript: string;
    silenceSecondsRemaining: number | null;
    voiceSettings: VoiceSettings;
    availableVoices: SpeechSynthesisVoice[];
    onVoiceRecord: () => void;
    onStopVoiceRecord: () => void;
    onCancelVoiceRecord: () => void;
    onSendPrompt: (prompt: string) => void;
    onApplyProposal: (proposal: DiffProposal) => void;
    onRejectProposal: (proposal: DiffProposal) => void;
    onRefreshStatus: () => void;
    onSaveVoiceSettings: (settings: VoiceSettings) => void;
    onSpeakMessage: (text: string) => void;
    onStopSpeech: () => void;
  }

  let {
    serverStatus,
    messages,
    isGenerating,
    voiceState,
    voiceVolume,
    voiceFrequencies,
    interimTranscript,
    silenceSecondsRemaining,
    voiceSettings,
    availableVoices,
    onVoiceRecord,
    onStopVoiceRecord,
    onCancelVoiceRecord,
    onSendPrompt,
    onApplyProposal,
    onRejectProposal,
    onRefreshStatus,
    onSaveVoiceSettings,
    onSpeakMessage,
    onStopSpeech,
  }: Props = $props();

  let promptText = $state("");
  let isDrawerOpen = $state(false);
  let isVoiceModalOpen = $state(false);
  let chatContainerEl: HTMLElement | null = $state(null);

  let isRecording = $derived(voiceState === "recording");
  let isTranscribing = $derived(voiceState === "transcribing");
  let isSpeaking = $derived(voiceState === "speaking");

  // Auto-open drawer when messages arrive or recording starts
  $effect(() => {
    if (messages.length > 0) {
      isDrawerOpen = true;
    }
  });

  // Auto-scroll chat to bottom
  $effect(() => {
    if (messages.length > 0 && chatContainerEl) {
      setTimeout(() => {
        if (chatContainerEl) {
          chatContainerEl.scrollTop = chatContainerEl.scrollHeight;
        }
      }, 50);
    }
  });

  function submitPrompt() {
    const trimmed = promptText.trim();
    if (!trimmed || isGenerating) return;
    if (!serverStatus.online) {
      isDrawerOpen = true;
      return;
    }
    onSendPrompt(trimmed);
    promptText = "";
    isDrawerOpen = true;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitPrompt();
    }
  }

  function handleQuickAction(text: string) {
    promptText = text;
    submitPrompt();
  }

  function toggleDrawer() {
    isDrawerOpen = !isDrawerOpen;
  }

  function toggleVoiceSettings() {
    isVoiceModalOpen = !isVoiceModalOpen;
  }

  function toggleAutoSpeak() {
    onSaveVoiceSettings({
      ...voiceSettings,
      autoSpeak: !voiceSettings.autoSpeak,
    });
    if (isSpeaking) {
      onStopSpeech();
    }
  }

  export function setPromptInput(text: string) {
    promptText = text;
  }
</script>

<footer class="bottom-dock-container" class:drawer-open={isDrawerOpen}>
  <!-- Voice Settings Modal -->
  <VoiceSettingsModal
    isOpen={isVoiceModalOpen}
    settings={voiceSettings}
    {availableVoices}
    onClose={() => (isVoiceModalOpen = false)}
    onSave={onSaveVoiceSettings}
  />

  <!-- Expandable AI Drawer -->
  {#if isDrawerOpen}
    <div class="copilot-drawer">
      <div class="drawer-header">
        <div class="drawer-header-left">
          <span class="copilot-badge">✨ Copilot</span>
          <span class="drawer-title">Document Mutation Agent</span>
          {#if serverStatus.online}
            <span class="status-pill online" title={`Connected to ${serverStatus.provider} (${serverStatus.model})`}>
              ● {serverStatus.provider}: {serverStatus.model || "ready"}
            </span>
          {:else}
            <span class="status-pill offline" title={serverStatus.error || "Server unavailable"}>
              ○ LLM Server Unavailable
            </span>
            <button class="status-retry-btn" onclick={onRefreshStatus} title="Retry connection">
              🔄 Retry
            </button>
          {/if}

          <!-- Voice Loop Status Pill -->
          <span class="status-pill voice" class:active={isRecording || isTranscribing || isSpeaking}>
            {#if isRecording}
              🎙️ Listening (Hands-Free)...
            {:else if isTranscribing}
              ⚡ Whisper transcribing...
            {:else if isSpeaking}
              🔊 Speaking reply...
            {:else}
              🎙️ Voice Loop Ready
            {/if}
          </span>
        </div>

        <div class="drawer-header-right">
          <!-- Quick Speech Mute / Unmute toggle -->
          <button
            class="icon-dock-btn"
            class:active={voiceSettings.autoSpeak}
            onclick={toggleAutoSpeak}
            title={voiceSettings.autoSpeak ? "Voice feedback ON (Click to mute)" : "Voice feedback MUTED (Click to unmute)"}
          >
            {voiceSettings.autoSpeak ? "🔊" : "🔇"}
          </button>

          <!-- Voice Settings Button -->
          <button
            class="icon-dock-btn"
            onclick={toggleVoiceSettings}
            title="Voice, Whisper & Hands-Free Settings"
          >
            ⚙️
          </button>

          <button class="drawer-close-btn" onclick={toggleDrawer} title="Close drawer">
            ✕
          </button>
        </div>
      </div>

      <!-- Quick Action Prompt Suggestions -->
      {#if serverStatus.online && messages.length <= 1 && !isRecording}
        <div class="quick-chips">
          <span class="quick-label">Try voice or text:</span>
          <button
            class="chip"
            onclick={() => handleQuickAction("Polish the CloudScale role using Google's XYZ formula with quantifiable metrics")}
          >
            🎯 XYZ Metrics on CloudScale
          </button>
          <button
            class="chip"
            onclick={() => handleQuickAction("Add Rust, Distributed Cache, and Event-Driven Architecture to Core Competencies")}
          >
            ⚡ Expand Skills
          </button>
          <button
            class="chip"
            onclick={() => handleQuickAction("Update .lead paragraph to sound more authoritative and metrics-driven")}
          >
            ✍️ Refine Summary
          </button>
          <button
            class="chip"
            onclick={() => handleQuickAction("In styles.css, change the accent primary color to #0ea5e9 and headers to deep slate")}
          >
            🎨 Style Palette
          </button>
        </div>
      {/if}

      <!-- Conversation & Diff Stream -->
      <div class="chat-thread" bind:this={chatContainerEl}>
        {#if !serverStatus.online}
          <div class="server-offline-notice">
            <div class="notice-icon">⚠️</div>
            <div class="notice-body">
              <strong>Local LLM Server is Unavailable</strong>
              <p>
                SmartCV connects directly to your local model runner for zero-cloud privacy.
                Please ensure <strong>Ollama</strong> (<code>ollama serve</code> / <code>ollama run qwen2.5-coder:14b</code>)
                or <strong>LM Studio</strong> (Local Server on port 1234) is running.
              </p>
              <div class="notice-actions">
                <button class="btn btn-secondary" onclick={onRefreshStatus}>
                  🔄 Check Server Connection Again
                </button>
              </div>
            </div>
          </div>
        {/if}

        {#each messages as msg (msg.id)}
          <div class="chat-message {msg.role}">
            <div class="message-meta">
              <span class="message-sender">{msg.role === "user" ? "You" : "Copilot"}</span>
              <span class="message-time">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>

              {#if msg.role === "assistant"}
                <button
                  class="btn-speak-msg"
                  onclick={() => onSpeakMessage(msg.content)}
                  title="Listen to this response"
                >
                  🔊 Listen
                </button>
              {/if}
            </div>

            <div class="message-content">
              {msg.content}
            </div>

            <!-- Diff Proposal Card if present -->
            {#if msg.proposal}
              <div class="diff-card">
                <div class="diff-card-header">
                  <div class="diff-title">
                    <span class="diff-file-tag {msg.proposal.targetFile}">
                      {msg.proposal.targetFile === "adoc" ? "cv.adoc" : "styles.css"}
                    </span>
                    {#if msg.proposal.sectionTitle}
                      <span class="diff-section-name">{msg.proposal.sectionTitle}</span>
                    {/if}
                  </div>
                  <div class="diff-status-label">
                    {#if msg.proposal.applied}
                      <span class="badge-applied">✓ Applied</span>
                    {:else if msg.proposal.rejected}
                      <span class="badge-rejected">✕ Discarded</span>
                    {:else}
                      <span class="badge-pending">Pending Approval (Say "Accept" or "Reject")</span>
                    {/if}
                  </div>
                </div>

                <div class="diff-explanation">
                  {msg.proposal.explanation}
                </div>

                <div class="diff-viewport">
                  {#each msg.proposal.diffLines as line}
                    <div class="diff-line {line.type}">
                      <span class="diff-sign">
                        {line.type === "add" ? "+" : line.type === "delete" ? "-" : " "}
                      </span>
                      <span class="diff-text">{line.content}</span>
                    </div>
                  {/each}
                </div>

                {#if !msg.proposal.applied && !msg.proposal.rejected}
                  <div class="diff-actions">
                    <button
                      class="btn btn-apply"
                      onclick={() => onApplyProposal(msg.proposal!)}
                      title="Apply this mutation to the document (or say 'Accept')"
                    >
                      ✓ Apply Changes
                    </button>
                    <button
                      class="btn btn-discard"
                      onclick={() => onRejectProposal(msg.proposal!)}
                      title="Discard this proposal (or say 'Reject')"
                    >
                      ✕ Discard
                    </button>
                  </div>
                {/if}
              </div>
            {/if}
          </div>
        {/each}

        {#if isGenerating}
          <div class="chat-message assistant generating">
            <div class="typing-indicator">
              <span></span><span></span><span></span>
            </div>
            <span class="generating-text">Analyzing CV & applying Google XYZ formulas...</span>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- Bottom Dock Input Bar -->
  <div class="bottom-dock-bar">
    <!-- Voice Record Button with active glowing & pulse state -->
    <button
      class="mic-btn"
      class:recording={isRecording}
      class:transcribing={isTranscribing}
      onclick={isRecording ? onStopVoiceRecord : onVoiceRecord}
      disabled={isTranscribing}
      title={isRecording ? "Click to stop recording & transcribe" : "Click to start hands-free voice loop (Whisper)"}
    >
      {#if isRecording}
        <span class="mic-stop-icon">■</span>
      {:else if isTranscribing}
        <span class="mic-icon spinner-small">⏳</span>
      {:else}
        <span class="mic-icon">🎙️</span>
      {/if}
    </button>

    <button
      class="toggle-drawer-btn"
      onclick={toggleDrawer}
      title={isDrawerOpen ? "Minimize Copilot Drawer" : "Open Copilot Drawer"}
    >
      <span class="drawer-icon">{isDrawerOpen ? "▼" : "▲"}</span>
      <span class="drawer-text">AI Copilot</span>
      {#if !serverStatus.online}
        <span class="dot-offline"></span>
      {:else}
        <span class="dot-online"></span>
      {/if}
    </button>

    <!-- If recording or transcribing, show live VoiceVisualizerBar -->
    {#if isRecording || isTranscribing}
      <VoiceVisualizerBar
        {isRecording}
        {isTranscribing}
        volume={voiceVolume}
        frequencies={voiceFrequencies}
        interimText={interimTranscript}
        {silenceSecondsRemaining}
        onStop={onStopVoiceRecord}
        onCancel={onCancelVoiceRecord}
      />
    {:else}
      <div class="prompt-input-wrapper">
        <input
          type="text"
          bind:value={promptText}
          onkeydown={handleKeydown}
          disabled={isGenerating}
          placeholder={serverStatus.online
            ? "Ask Copilot or hit 🎙️ for hands-free voice commands ('Accept', 'Reject', 'Change...')"
            : "Local LLM server offline — start Ollama/LM Studio to interact..."}
          autocomplete="off"
        />
        <button
          class="voice-settings-btn"
          onclick={toggleVoiceSettings}
          title="Voice, Whisper & Hands-Free Settings"
        >
          ⚙️
        </button>
        <button
          class="send-btn"
          onclick={submitPrompt}
          disabled={isGenerating || !promptText.trim()}
          title="Send instruction to Copilot"
        >
          <span>{isGenerating ? "Thinking..." : "Send"}</span>
        </button>
      </div>
    {/if}
  </div>
</footer>
