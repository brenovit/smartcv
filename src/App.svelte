<script lang="ts">
  import { onMount } from "svelte";
  import TopBar from "./components/TopBar.svelte";
  import EditorPane from "./components/EditorPane.svelte";
  import PreviewPane from "./components/PreviewPane.svelte";
  import BottomDock from "./components/BottomDock.svelte";
  import { AsciiDocCompiler } from "./compiler/asciidoc";
  import { DEFAULT_CV } from "./templates/defaultCv";
  import { DEFAULT_STYLES } from "./templates/defaultStyles";
  import { CopilotClient } from "./agent/copilot";
  import { VoiceManager } from "./voice/voiceManager";
  import { parseVoiceCommand } from "./voice/voiceCommands";
  import type {
    AgentMessage,
    DiffProposal,
    LLMServerStatus,
  } from "./agent/types";
  import type {
    VoiceRecorderState,
    VoiceSettings,
  } from "./voice/types";

  let currentTab = $state<"adoc" | "css">("adoc");
  let adocContent = $state(localStorage.getItem("smartcv_adoc") || DEFAULT_CV);
  let cssContent = $state(
    localStorage.getItem("smartcv_css") || DEFAULT_STYLES,
  );
  let isPagedMode = $state(true);
  let isExporting = $state(false);
  let compileStatus = $state<"Ready" | "Compiling...">("Ready");
  let compiledHtml = $state("");
  let compilationError = $state("");
  let splitPercent = $state(50);
  let isDragging = $state(false);

  // Copilot Agent State
  const copilot = new CopilotClient();
  let serverStatus = $state<LLMServerStatus>({
    online: false,
    provider: "none",
    model: "",
    availableModels: [],
    endpoint: "",
  });
  let messages = $state<AgentMessage[]>([]);
  let isGenerating = $state(false);

  // Voice Loop State (Phase 4 & Hands-Free)
  const voiceManager = new VoiceManager();
  let voiceState = $state<VoiceRecorderState>("idle");
  let voiceVolume = $state(0);
  let voiceFrequencies = $state(new Uint8Array(32));
  let interimTranscript = $state("");
  let silenceSecondsRemaining = $state<number | null>(null);
  let voiceSettings = $state<VoiceSettings>(voiceManager.settings);
  let availableVoices = $state<SpeechSynthesisVoice[]>([]);
  let isManualVoiceStopped = $state(false);

  let editorPaneRef: ReturnType<typeof EditorPane> | null = $state(null);
  let previewPaneRef: ReturnType<typeof PreviewPane> | null = $state(null);
  let bottomDockRef: ReturnType<typeof BottomDock> | null = $state(null);
  const compiler = new AsciiDocCompiler();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let compileRequestId = 0;
  let continuousResumeTimer: ReturnType<typeof setTimeout> | null = null;

  let activeEditorValue = $derived(
    currentTab === "adoc" ? adocContent : cssContent,
  );

  async function checkServer() {
    serverStatus = await copilot.checkStatus();
  }

  async function compileDoc() {
    const requestId = ++compileRequestId;
    const content = adocContent;
    compileStatus = "Compiling...";
    const { html, error } = await compiler.compile(content);
    if (requestId !== compileRequestId) return;

    compiledHtml = html;
    compilationError = error || "";
    compileStatus = "Ready";
  }

  function scheduleCompile() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      compileDoc();
    }, 180);
  }

  function handleEditorChange(newVal: string) {
    if (currentTab === "adoc") {
      adocContent = newVal;
      localStorage.setItem("smartcv_adoc", newVal);
      scheduleCompile();
    } else {
      cssContent = newVal;
      localStorage.setItem("smartcv_css", newVal);
      // CSS changes reflect immediately in preview
    }
  }

  function handleSelectTab(tab: "adoc" | "css") {
    currentTab = tab;
  }

  function handleTogglePaged() {
    isPagedMode = !isPagedMode;
  }

  function handleSaveVersion() {
    alert("Multi-file version snapshots are scheduled for Phase 5!");
  }

  async function handleExportPdf() {
    isExporting = true;
    try {
      if (!isPagedMode) {
        isPagedMode = true;
        // Allow Paged.js flow to render
        await new Promise((r) => setTimeout(r, 250));
      }
      previewPaneRef?.printDocument();
    } finally {
      setTimeout(() => {
        isExporting = false;
      }, 1000);
    }
  }

  // --- Voice & Hands-Free Interaction (Phase 4) ---
  function scheduleContinuousResume(delayMs: number = 500) {
    if (!voiceSettings.continuousListening || isManualVoiceStopped) return;
    if (continuousResumeTimer) clearTimeout(continuousResumeTimer);
    continuousResumeTimer = setTimeout(async () => {
      if (!voiceManager.isRecording && !isGenerating && !isManualVoiceStopped) {
        try {
          await voiceManager.startRecording();
        } catch (e) {
          console.warn("Could not resume continuous listening:", e);
        }
      }
    }, delayMs);
  }

  async function handleVoiceRecord() {
    isManualVoiceStopped = false;
    if (continuousResumeTimer) clearTimeout(continuousResumeTimer);
    try {
      await voiceManager.startRecording();
    } catch (err: any) {
      alert(`Microphone error: ${err?.message || "Failed to start recording."}`);
    }
  }

  async function handleUserStopVoiceRecord() {
    isManualVoiceStopped = true;
    if (continuousResumeTimer) clearTimeout(continuousResumeTimer);
    await handleStopVoiceRecord(true);
  }

  async function handleStopVoiceRecord(isUserManualStop: boolean = false) {
    try {
      const transcript = await voiceManager.stopAndTranscribe();
      if (!transcript || !transcript.trim()) {
        // No speech detected — stop cleanly without error
        return;
      }

      const trimmedText = transcript.trim();

      // Check if there is a pending diff proposal to accept/reject
      const pendingMsg = [...messages].reverse().find(
        (m) => m.proposal && !m.proposal.applied && !m.proposal.rejected
      );

      if (voiceSettings.enableVoiceCommands && pendingMsg && pendingMsg.proposal) {
        const cmd = parseVoiceCommand(trimmedText, true);

        if (cmd.type === "accept") {
          handleApplyProposal(pendingMsg.proposal);
          const confirmMsg: AgentMessage = {
            id: `asst-${Date.now()}`,
            role: "assistant",
            content: `✓ Applied proposed changes to ${pendingMsg.proposal.targetFile === "adoc" ? "cv.adoc" : "styles.css"} on your voice command.`,
            timestamp: Date.now(),
          };
          messages = [...messages, confirmMsg];

          if (voiceSettings.autoSpeak) {
            await voiceManager.speakReply("Changes accepted and applied.");
          }
          if (voiceSettings.continuousListening && !isUserManualStop && !isManualVoiceStopped) {
            scheduleContinuousResume(400);
          }
          return;
        }

        if (cmd.type === "reject") {
          handleRejectProposal(pendingMsg.proposal);
          const discardMsg: AgentMessage = {
            id: `asst-${Date.now()}`,
            role: "assistant",
            content: `✕ Discarded proposed changes on your voice command.`,
            timestamp: Date.now(),
          };
          messages = [...messages, discardMsg];

          if (voiceSettings.autoSpeak) {
            await voiceManager.speakReply("Proposal discarded.");
          }
          if (voiceSettings.continuousListening && !isUserManualStop && !isManualVoiceStopped) {
            scheduleContinuousResume(400);
          }
          return;
        }
      }

      // If regular instruction / change prompt
      if (voiceSettings.autoSubmit) {
        await handleSendPrompt(trimmedText);
        if (voiceSettings.continuousListening && !isUserManualStop && !isManualVoiceStopped) {
          scheduleContinuousResume(800);
        }
      } else {
        bottomDockRef?.setPromptInput(trimmedText);
      }
    } catch (err: any) {
      console.warn("Voice transcription warning:", err);
      // Only display message if there was a real error (not empty speech)
      if (err?.message && !err.message.includes("No speech")) {
        const errorMsg: AgentMessage = {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: `❌ Voice error: ${err.message}.`,
          timestamp: Date.now(),
        };
        messages = [...messages, errorMsg];
      }
    }
  }

  function handleCancelVoiceRecord() {
    isManualVoiceStopped = true;
    if (continuousResumeTimer) clearTimeout(continuousResumeTimer);
    voiceManager.cancelRecording();
  }

  function handleSaveVoiceSettings(newSettings: VoiceSettings) {
    voiceManager.updateSettings(newSettings);
    voiceSettings = { ...newSettings };
  }

  function handleSpeakMessage(text: string) {
    voiceManager.speakReply(text);
  }

  function handleStopSpeech() {
    voiceManager.stopSpeaking();
  }

  async function handleSendPrompt(prompt: string) {
    // Add user message to conversation
    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };
    messages = [...messages, userMsg];
    isGenerating = true;

    try {
      // Execute mutation with current document content
      const { replyText, proposal } = await copilot.executeMutation(
        prompt,
        adocContent,
        cssContent,
      );

      const assistantMsg: AgentMessage = {
        id: `asst-${Date.now()}`,
        role: "assistant",
        content: replyText,
        proposal,
        timestamp: Date.now(),
      };
      messages = [...messages, assistantMsg];

      // Voice TTS feedback if autoSpeak is enabled
      if (voiceSettings.autoSpeak) {
        await voiceManager.speakReply(replyText);
      }
    } catch (err: any) {
      const errorMsg: AgentMessage = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `❌ Error executing mutation: ${err?.message || "Unknown error"}. Check if Ollama/LM Studio is running.`,
        timestamp: Date.now(),
      };
      messages = [...messages, errorMsg];
      await checkServer();
    } finally {
      isGenerating = false;
    }
  }

  function handleApplyProposal(proposal: DiffProposal) {
    if (proposal.targetFile === "adoc") {
      let updated: string;
      if (adocContent.includes(proposal.originalText)) {
        updated = adocContent.replace(
          proposal.originalText,
          proposal.replacementText,
        );
      } else {
        // Full file replacement
        updated = proposal.replacementText;
      }
      adocContent = updated;
      localStorage.setItem("smartcv_adoc", updated);
      if (currentTab === "adoc") {
        editorPaneRef?.setValue(updated);
      } else {
        currentTab = "adoc";
      }
      scheduleCompile();
    } else {
      let updated: string;
      if (cssContent.includes(proposal.originalText)) {
        updated = cssContent.replace(
          proposal.originalText,
          proposal.replacementText,
        );
      } else {
        updated = proposal.replacementText;
      }
      cssContent = updated;
      localStorage.setItem("smartcv_css", updated);
      if (currentTab === "css") {
        editorPaneRef?.setValue(updated);
      } else {
        currentTab = "css";
      }
    }

    // Mark proposal as applied in message state
    proposal.applied = true;
    messages = [...messages];
  }

  function handleRejectProposal(proposal: DiffProposal) {
    proposal.rejected = true;
    messages = [...messages];
  }

  // Split resize dragging
  function handleMouseDown(e: MouseEvent) {
    isDragging = true;
    e.preventDefault();
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging) return;
    const newPercent = (e.clientX / window.innerWidth) * 100;
    if (newPercent > 20 && newPercent < 80) {
      splitPercent = newPercent;
      editorPaneRef?.layout();
    }
  }

  function handleMouseUp() {
    if (isDragging) {
      isDragging = false;
      editorPaneRef?.layout();
    }
  }

  function handleWindowResize() {
    editorPaneRef?.layout();
  }

  onMount(() => {
    compileDoc();
    checkServer();
    setTimeout(() => {
      editorPaneRef?.layout();
    }, 100);

    // Subscribe to VoiceManager events
    const unsubState = voiceManager.subscribeState((s) => (voiceState = s));
    const unsubVisualizer = voiceManager.subscribeVisualizer((d) => {
      voiceVolume = d.volume;
      voiceFrequencies = d.frequencies;
      silenceSecondsRemaining = d.silenceSecondsRemaining;
    });
    const unsubInterim = voiceManager.subscribeInterim((t) => (interimTranscript = t));
    const unsubSilence = voiceManager.subscribeSilenceTrigger(() => {
      handleStopVoiceRecord();
    });

    // Load available browser voices
    const loadVoices = () => {
      availableVoices = voiceManager.getVoices();
    };
    loadVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      unsubState();
      unsubVisualizer();
      unsubInterim();
      unsubSilence();
      if (continuousResumeTimer) clearTimeout(continuousResumeTimer);
    };
  });
</script>

<svelte:window
  onmousemove={handleMouseMove}
  onmouseup={handleMouseUp}
  onresize={handleWindowResize}
/>

<div
  class="studio-container"
  style:cursor={isDragging ? "col-resize" : "default"}
>
  <TopBar
    {currentTab}
    {compileStatus}
    {isPagedMode}
    {isExporting}
    onSelectTab={handleSelectTab}
    onTogglePaged={handleTogglePaged}
    onSaveVersion={handleSaveVersion}
    onExportPdf={handleExportPdf}
  />

  <main class="workspace-split">
    <div style="width: {splitPercent}%; height: 100%; display: flex;">
      <EditorPane
        bind:this={editorPaneRef}
        {currentTab}
        value={activeEditorValue}
        onChange={handleEditorChange}
      />
    </div>

    <!-- Center Divider Gutter -->
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      class="gutter"
      class:dragging={isDragging}
      role="separator"
      aria-orientation="vertical"
      aria-valuenow={splitPercent}
      onmousedown={handleMouseDown}
      title="Drag to resize"
    ></div>

    <PreviewPane
      bind:this={previewPaneRef}
      {isPagedMode}
      {compiledHtml}
      errorMessage={compilationError}
      {cssContent}
      onRefresh={compileDoc}
    />
  </main>

  <BottomDock
    bind:this={bottomDockRef}
    {serverStatus}
    {messages}
    {isGenerating}
    {voiceState}
    {voiceVolume}
    {voiceFrequencies}
    {interimTranscript}
    {silenceSecondsRemaining}
    {voiceSettings}
    {availableVoices}
    onVoiceRecord={handleVoiceRecord}
    onStopVoiceRecord={handleUserStopVoiceRecord}
    onCancelVoiceRecord={handleCancelVoiceRecord}
    onSendPrompt={handleSendPrompt}
    onApplyProposal={handleApplyProposal}
    onRejectProposal={handleRejectProposal}
    onRefreshStatus={checkServer}
    onSaveVoiceSettings={handleSaveVoiceSettings}
    onSpeakMessage={handleSpeakMessage}
    onStopSpeech={handleStopSpeech}
  />
</div>
