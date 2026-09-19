<script lang="ts">
  interface Props {
    currentTab: "adoc" | "css";
    compileStatus: "Ready" | "Compiling...";
    isA4Mode: boolean;
    onSelectTab: (tab: "adoc" | "css") => void;
    onToggleA4: () => void;
    onSaveVersion: () => void;
    onExportPdf: () => void;
  }

  let {
    currentTab,
    compileStatus,
    isA4Mode,
    onSelectTab,
    onToggleA4,
    onSaveVersion,
    onExportPdf
  }: Props = $props();
</script>

<header class="top-bar">
  <div class="brand-group">
    <div class="brand-badge">SmartCV</div>
    <span class="brand-title">Studio</span>
    <span
      class="status-indicator"
      class:compiling={compileStatus === "Compiling..."}
    >
      {compileStatus}
    </span>
  </div>

  <div class="file-tabs">
    <button
      class="tab-btn"
      class:active={currentTab === "adoc"}
      onclick={() => onSelectTab("adoc")}
    >
      <span class="tab-icon">📄</span> cv.adoc
    </button>
    <button
      class="tab-btn"
      class:active={currentTab === "css"}
      onclick={() => onSelectTab("css")}
    >
      <span class="tab-icon">🎨</span> styles.css
    </button>
  </div>

  <div class="actions-group">
    <button
      class="btn btn-secondary"
      class:active={isA4Mode}
      onclick={onToggleA4}
      title="Toggle A4 Print Sheet Boundaries"
    >
      <span class="btn-icon">📐</span> A4 Preview
    </button>
    <button
      class="btn btn-secondary"
      onclick={onSaveVersion}
      title="Save snapshot version (Phase 5)"
    >
      <span class="btn-icon">💾</span> Save Version
    </button>
    <button
      class="btn btn-primary"
      onclick={onExportPdf}
      title="Export PDF (Phase 2)"
    >
      <span class="btn-icon">⬇️</span> Export PDF
    </button>
  </div>
</header>
