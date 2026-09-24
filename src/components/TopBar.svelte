<script lang="ts">
  interface Props {
    currentTab: "adoc" | "css";
    compileStatus: "Ready" | "Compiling...";
    isPagedMode: boolean;
    isExporting?: boolean;
    adocDirty?: boolean;
    cssDirty?: boolean;
    versionsCount?: number;
    onSelectTab: (tab: "adoc" | "css") => void;
    onTogglePaged: () => void;
    onSaveVersion: () => void;
    onOpenHistory: () => void;
    onExportPdf: () => void;
  }

  let {
    currentTab,
    compileStatus,
    isPagedMode,
    isExporting = false,
    adocDirty = false,
    cssDirty = false,
    versionsCount = 0,
    onSelectTab,
    onTogglePaged,
    onSaveVersion,
    onOpenHistory,
    onExportPdf
  }: Props = $props();

  let hasUnsavedChanges = $derived(adocDirty || cssDirty);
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
      class:has-changes={adocDirty}
      onclick={() => onSelectTab("adoc")}
      title="cv.adoc {adocDirty ? '(unsaved changes)' : ''}"
    >
      <span class="tab-icon">📄</span> cv.adoc
      {#if adocDirty}
        <span class="dirty-indicator" title="Unsaved changes">●</span>
      {/if}
    </button>
    <button
      class="tab-btn"
      class:active={currentTab === "css"}
      class:has-changes={cssDirty}
      onclick={() => onSelectTab("css")}
      title="styles.css {cssDirty ? '(unsaved changes)' : ''}"
    >
      <span class="tab-icon">🎨</span> styles.css
      {#if cssDirty}
        <span class="dirty-indicator" title="Unsaved changes">●</span>
      {/if}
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
      class="btn btn-secondary history-btn"
      onclick={onOpenHistory}
      title="View snapshot history and diffs"
    >
      <span class="btn-icon">🕒</span> History
      {#if versionsCount > 0}
        <span class="history-badge">{versionsCount}</span>
      {/if}
    </button>
    <button
      class="btn btn-secondary"
      class:btn-highlight={hasUnsavedChanges}
      onclick={onSaveVersion}
      title="Save snapshot version to career.db"
    >
      <span class="btn-icon">💾</span> Save Version
      {#if hasUnsavedChanges}
        <span class="save-dot">●</span>
      {/if}
    </button>
    <button
      class="btn btn-primary"
      onclick={onExportPdf}
      disabled={isExporting}
      title="Print / Save PDF (via Paged.js)"
    >
      <span class="btn-icon">{isExporting ? "⏳" : "🖨️"}</span> {isExporting ? "Preparing..." : "Print"}
    </button>
  </div>
</header>
