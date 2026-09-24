<script lang="ts">
  interface Props {
    currentTab: "adoc" | "css";
    compileStatus: "Ready" | "Compiling...";
    isPagedMode: boolean;
    isExporting?: boolean;
    onSelectTab: (tab: "adoc" | "css") => void;
    onTogglePaged: () => void;
    onSaveVersion: () => void;
    onExportPdf: () => void;
  }

  let {
    currentTab,
    compileStatus,
    isPagedMode,
    isExporting = false,
    onSelectTab,
    onTogglePaged,
    onSaveVersion,
    onExportPdf
  }: Props = $props();
</script>

<header class="top-bar">
  <div class="brand-group">
    <div class="brand-badge" style="padding: 4px;"><img src="/favicon.svg" alt="SmartCV Icon" width="18" height="18" style="display: block;" /></div>
    <span class="brand-title">SmartCV</span>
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
      class:active={isPagedMode}
      onclick={onTogglePaged}
      title="Toggle Paged View (A4) / Continuous View"
    >
      <span class="btn-icon">{isPagedMode ? "📄" : "📜"}</span> {isPagedMode ? "Paged View" : "Continuous"}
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
      disabled={isExporting}
      title="Export PDF (via Paged.js + Print)"
    >
      <span class="btn-icon">{isExporting ? "⏳" : "⬇️"}</span> {isExporting ? "Preparing..." : "Export PDF"}
    </button>
  </div>
</header>
