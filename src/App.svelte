<script lang="ts">
  import { onMount } from "svelte";
  import TopBar from "./components/TopBar.svelte";
  import EditorPane from "./components/EditorPane.svelte";
  import PreviewPane from "./components/PreviewPane.svelte";
  import BottomDock from "./components/BottomDock.svelte";
  import { AsciiDocCompiler } from "./compiler/asciidoc";
  import { DEFAULT_CV } from "./templates/defaultCv";
  import { DEFAULT_STYLES } from "./templates/defaultStyles";

  let currentTab = $state<"adoc" | "css">("adoc");
  let adocContent = $state(localStorage.getItem("smartcv_adoc") || DEFAULT_CV);
  let cssContent = $state(localStorage.getItem("smartcv_css") || DEFAULT_STYLES);
  let isPagedMode = $state(true);
  let isExporting = $state(false);
  let compileStatus = $state<"Ready" | "Compiling...">("Ready");
  let compiledHtml = $state("");
  let compilationError = $state("");
  let splitPercent = $state(50);
  let isDragging = $state(false);

  let editorPaneRef: ReturnType<typeof EditorPane> | null = $state(null);
  let previewPaneRef: ReturnType<typeof PreviewPane> | null = $state(null);
  const compiler = new AsciiDocCompiler();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  let activeEditorValue = $derived(currentTab === "adoc" ? adocContent : cssContent);

  async function compileDoc() {
    compileStatus = "Compiling...";
    const { html, error } = await compiler.compile(adocContent);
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

  function handleVoiceRecord() {
    alert("Local Whisper Voice Loop is scheduled for Phase 4!");
  }

  function handleSendPrompt(prompt: string) {
    alert(`AI Document Mutation Agent is scheduled for Phase 3! (Instruction: "${prompt}")`);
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
    setTimeout(() => {
      editorPaneRef?.layout();
    }, 100);
  });
</script>

<svelte:window
  onmousemove={handleMouseMove}
  onmouseup={handleMouseUp}
  onresize={handleWindowResize}
/>

<div class="studio-container" style:cursor={isDragging ? "col-resize" : "default"}>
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
    onVoiceRecord={handleVoiceRecord}
    onSendPrompt={handleSendPrompt}
  />
</div>
