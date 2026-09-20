<script lang="ts">
  import type { AgentMessage, DiffProposal, LLMServerStatus } from "../agent/types";

  interface Props {
    serverStatus: LLMServerStatus;
    messages: AgentMessage[];
    isGenerating: boolean;
    onVoiceRecord: () => void;
    onSendPrompt: (prompt: string) => void;
    onApplyProposal: (proposal: DiffProposal) => void;
    onRejectProposal: (proposal: DiffProposal) => void;
    onRefreshStatus: () => void;
  }

  let {
    serverStatus,
    messages,
    isGenerating,
    onVoiceRecord,
    onSendPrompt,
    onApplyProposal,
    onRejectProposal,
    onRefreshStatus,
  }: Props = $props();

  let promptText = $state("");
  let isDrawerOpen = $state(false);
  let chatContainerEl: HTMLElement | null = $state(null);

  // Auto-open drawer when messages arrive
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
</script>

<footer class="bottom-dock-container" class:drawer-open={isDrawerOpen}>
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
        </div>
        <div class="drawer-header-right">
          <button class="drawer-close-btn" onclick={toggleDrawer} title="Close drawer">
            ✕
          </button>
        </div>
      </div>

      <!-- Quick Action Prompt Suggestions -->
      {#if serverStatus.online && messages.length <= 1}
        <div class="quick-chips">
          <span class="quick-label">Try:</span>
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
                      <span class="badge-pending">Pending Approval</span>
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
                      title="Apply this mutation to the document"
                    >
                      ✓ Apply Changes
                    </button>
                    <button
                      class="btn btn-discard"
                      onclick={() => onRejectProposal(msg.proposal!)}
                      title="Discard this proposal"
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
    <button
      class="mic-btn"
      onclick={onVoiceRecord}
      title="Voice Journal (Phase 4)"
    >
      <span class="mic-icon">🎙️</span>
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

    <div class="prompt-input-wrapper">
      <input
        type="text"
        bind:value={promptText}
        onkeydown={handleKeydown}
        disabled={isGenerating}
        placeholder={serverStatus.online
          ? "Ask Copilot: e.g. 'Polish CloudScale with STAR formula', 'Add Kubernetes to Skills'..."
          : "Local LLM server offline — start Ollama/LM Studio to interact..."}
        autocomplete="off"
      />
      <button
        class="send-btn"
        onclick={submitPrompt}
        disabled={isGenerating || !promptText.trim()}
        title="Send instruction to Copilot"
      >
        <span>{isGenerating ? "Thinking..." : "Send"}</span>
      </button>
    </div>
  </div>
</footer>
