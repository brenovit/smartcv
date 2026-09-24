<script lang="ts">
  import { onMount } from "svelte";
  import TopBar from "./components/TopBar.svelte";
  import EditorPane from "./components/EditorPane.svelte";
  import PreviewPane from "./components/PreviewPane.svelte";
  import BottomDock from "./components/BottomDock.svelte";
  import SaveVersionModal from "./components/SaveVersionModal.svelte";
  import VoiceSettingsModal from "./components/VoiceSettingsModal.svelte";
  import VersionHistoryDrawer from "./components/VersionHistoryDrawer.svelte";
  import { AsciiDocCompiler } from "./compiler/asciidoc";
  import { DEFAULT_CV } from "./templates/defaultCv";
  import { DEFAULT_STYLES } from "./templates/defaultStyles";
  import { CopilotClient } from "./agent/copilot";
  import { VoiceManager } from "./voice/voiceManager";
  import { parseVoiceCommand } from "./voice/voiceCommands";
  import { VersionService } from "./versioning/versionService";
  import type {
    AgentMessage,
    DiffProposal,
    LLMServerStatus,
  } from "./agent/types";
  import type {
    VoiceRecorderState,
    VoiceSettings,
  } from "./voice/types";
  import type {
    CvVersion,
    CvVersionSummary,
    DirtyState,
  } from "./versioning/types";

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

  // Version History State (Phase 5)
  const versionService = new VersionService();
  let versions = $state<CvVersionSummary[]>([]);
  let latestVersion = $state<CvVersion | null>(null);
  let activeVersionDetail = $state<CvVersion | null>(null);
  let isSaveModalOpen = $state(false);
  let isVoiceSettingsModalOpen = $state(false);
  let isHistoryDrawerOpen = $state(false);
  let isLoadingDetail = $state(false);
  let toastMessage = $state<string | null>(null);
  let toastType = $state<"info" | "success">("success");
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  let dirtyState = $derived(
    versionService.checkDirtyState(adocContent, cssContent, latestVersion),
  );
  let suggestedTag = $derived(`v1.${versions.length}`);

  let activeEditorValue = $derived(
    currentTab === "adoc" ? adocContent : cssContent,
  );

  async function checkServer() {
    serverStatus = await copilot.checkStatus();
  }

  function showToast(msg: string, type: "info" | "success" = "success") {
    toastMessage = msg;
    toastType = type;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = null;
    }, 3500);
  }

  async function loadVersions() {
    try {
      const list = await versionService.fetchVersions();
      versions = list;
      const latest = await versionService.getLatestVersion();
      latestVersion = latest;
      // If table is completely empty, initialize baseline
      if (list.length === 0) {
        const initial = await versionService.saveVersion({
          tag: "v1.0",
          message: "Initial resume and styles baseline",
          adocContent,
          cssContent,
        });
        versions = await versionService.fetchVersions();
        latestVersion = initial;
      }
    } catch (e) {
      console.warn("Could not load initial versions:", e);
    }
  }

  function handleSaveVersionClick() {
    isSaveModalOpen = true;
  }

  async function handleSaveVersionSubmit(tag: string, message: string) {
    try {
      const saved = await versionService.saveVersion({
        tag,
        message,
        adocContent,
        cssContent,
      });
      versions = await versionService.fetchVersions();
      latestVersion = saved;
      activeVersionDetail = saved;
      isSaveModalOpen = false;
      showToast(`Snapshot ${saved.tag} saved to career.db!`, "success");
      if (voiceSettings.autoSpeak) {
        await voiceManager.speakReply(`Snapshot ${saved.tag} saved.`);
      }
    } catch (e: any) {
      alert(`Failed to save version: ${e?.message || "Unknown error"}`);
    }
  }

  function handleOpenHistory() {
    isHistoryDrawerOpen = true;
    if (!activeVersionDetail && versions.length > 0) {
      handleSelectVersion(versions[0].id);
    }
  }

  async function handleSelectVersion(id: number) {
    isLoadingDetail = true;
    try {
      const detail = await versionService.getVersion(id);
      activeVersionDetail = detail;
    } finally {
      isLoadingDetail = false;
    }
  }

  async function handleRestoreVersion(version: CvVersion) {
    adocContent = version.adocContent;
    cssContent = version.cssContent;
    localStorage.setItem("smartcv_adoc", version.adocContent);
    localStorage.setItem("smartcv_css", version.cssContent);

    if (currentTab === "adoc") {
      editorPaneRef?.setValue(version.adocContent);
    } else {
      editorPaneRef?.setValue(version.cssContent);
    }

    scheduleCompile();
    latestVersion = version;
    isHistoryDrawerOpen = false;
    showToast(`Restored snapshot ${version.tag}!`, "success");

    if (voiceSettings.autoSpeak) {
      await voiceManager.speakReply(`Restored snapshot ${version.tag}.`);
    }
  }

  async function handleDeleteVersion(id: number) {
    const success = await versionService.deleteVersion(id);
    if (success) {
      versions = await versionService.fetchVersions();
      if (activeVersionDetail?.id === id) {
        activeVersionDetail = versions.length > 0 ? await versionService.getVersion(versions[0].id) : null;
      }
      latestVersion = await versionService.getLatestVersion();
      showToast("Snapshot deleted.", "info");
    }
  }

  function handleGlobalKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      handleSaveVersionClick();
    }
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

  function handleResetDefault() {
    const isAdoc = currentTab === "adoc";
    const docName = isAdoc ? "cv.adoc" : "styles.css";
    if (confirm(`Are you sure you want to replace current ${docName} with default ${isAdoc ? "template" : "styles"}?`)) {
      if (isAdoc) {
        adocContent = DEFAULT_CV;
        localStorage.setItem("smartcv_adoc", DEFAULT_CV);
        editorPaneRef?.setValue(DEFAULT_CV);
        scheduleCompile();
        showToast("Reset cv.adoc to default template", "info");
      } else {
        cssContent = DEFAULT_STYLES;
        localStorage.setItem("smartcv_css", DEFAULT_STYLES);
        editorPaneRef?.setValue(DEFAULT_STYLES);
        showToast("Reset styles.css to default styles", "info");
      }
    }
  }

  function handleSelectTab(tab: "adoc" | "css") {
    currentTab = tab;
  }

  function handleTogglePaged() {
    isPagedMode = !isPagedMode;
  }

  function handleSaveVersion() {
    handleSaveVersionClick();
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

      if (voiceSettings.enableVoiceCommands) {
        if (pendingMsg && pendingMsg.proposal) {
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

        const generalCmd = parseVoiceCommand(trimmedText, false);
        if (generalCmd.type === "save_version") {
          handleSaveVersionClick();
          if (voiceSettings.autoSpeak) {
            await voiceManager.speakReply("Opening save version snapshot.");
          }
          if (voiceSettings.continuousListening && !isUserManualStop && !isManualVoiceStopped) {
            scheduleContinuousResume(600);
          }
          return;
        }

        if (generalCmd.type === "open_history") {
          handleOpenHistory();
          if (voiceSettings.autoSpeak) {
            await voiceManager.speakReply("Opening version history.");
          }
          if (voiceSettings.continuousListening && !isUserManualStop && !isManualVoiceStopped) {
            scheduleContinuousResume(600);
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

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') {
      splitPercent = Math.max(20, splitPercent - 2);
      editorPaneRef?.layout();
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      splitPercent = Math.min(80, splitPercent + 2);
      editorPaneRef?.layout();
      e.preventDefault();
    } else if (e.key === 'Home') {
      splitPercent = 50;
      editorPaneRef?.layout();
      e.preventDefault();
    }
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
    loadVersions();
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
  onkeydown={handleGlobalKeydown}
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
    adocDirty={dirtyState.adocDirty}
    cssDirty={dirtyState.cssDirty}
    versionsCount={versions.length}
    onSelectTab={handleSelectTab}
    onTogglePaged={handleTogglePaged}
    onSaveVersion={handleSaveVersionClick}
    onOpenHistory={handleOpenHistory}
    onExportPdf={handleExportPdf}
  />

  <main class="workspace-split">
    <div style="width: {splitPercent}%; height: 100%; display: flex;">
      <EditorPane
        bind:this={editorPaneRef}
        {currentTab}
        value={activeEditorValue}
        onChange={handleEditorChange}
        onResetDefault={handleResetDefault}
      />
    </div>

    <!-- Center Divider Gutter -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="gutter"
      class:dragging={isDragging}
      role="separator"
      tabindex="0"
      aria-orientation="vertical"
      aria-valuenow={Math.round(splitPercent)}
      aria-valuemin={20}
      aria-valuemax={80}
      aria-label="Resize workspace split"
      onmousedown={handleMouseDown}
      onkeydown={handleKeyDown}
      title="Drag or use arrow keys to resize"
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
    onOpenVoiceSettings={() => (isVoiceSettingsModalOpen = true)}
  />

  <SaveVersionModal
    isOpen={isSaveModalOpen}
    {suggestedTag}
    {dirtyState}
    onClose={() => (isSaveModalOpen = false)}
    onSave={handleSaveVersionSubmit}
  />

  <VoiceSettingsModal
    isOpen={isVoiceSettingsModalOpen}
    settings={voiceSettings}
    {availableVoices}
    onClose={() => (isVoiceSettingsModalOpen = false)}
    onSave={handleSaveVoiceSettings}
  />

  <VersionHistoryDrawer
    isOpen={isHistoryDrawerOpen}
    {versions}
    {activeVersionDetail}
    {dirtyState}
    {isLoadingDetail}
    onClose={() => (isHistoryDrawerOpen = false)}
    onSelectVersion={handleSelectVersion}
    onRestoreVersion={handleRestoreVersion}
    onDeleteVersion={handleDeleteVersion}
    onOpenSaveModal={() => {
      isHistoryDrawerOpen = false;
      isSaveModalOpen = true;
    }}
  />

  {#if toastMessage}
    <div class="toast-notification {toastType}">
      <span>{toastType === "success" ? "✓" : "ℹ"}</span>
      <span>{toastMessage}</span>
    </div>
  {/if}
</div>
