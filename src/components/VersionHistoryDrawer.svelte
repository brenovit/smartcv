<script lang="ts">
  import type { CvVersion, CvVersionSummary, DirtyState } from "../versioning/types";
  import { parseUnifiedDiff } from "../versioning/diffEngine";

  interface Props {
    isOpen: boolean;
    versions: CvVersionSummary[];
    activeVersionDetail: CvVersion | null;
    dirtyState: DirtyState;
    isLoadingDetail: boolean;
    onClose: () => void;
    onSelectVersion: (id: number) => void;
    onRestoreVersion: (version: CvVersion) => void;
    onDeleteVersion: (id: number) => void;
    onOpenSaveModal: () => void;
  }

  let {
    isOpen,
    versions,
    activeVersionDetail,
    dirtyState,
    isLoadingDetail,
    onClose,
    onSelectVersion,
    onRestoreVersion,
    onDeleteVersion,
    onOpenSaveModal,
  }: Props = $props();

  let diffSubTab = $state<"adoc-diff" | "css-diff" | "adoc-raw" | "css-raw">("adoc-diff");
  let confirmingRestoreId = $state<number | null>(null);
  let copyFeedback = $state<string | null>(null);

  let parsedAdocDiff = $derived(
    activeVersionDetail?.adocDiff ? parseUnifiedDiff(activeVersionDetail.adocDiff) : []
  );

  let parsedCssDiff = $derived(
    activeVersionDetail?.cssDiff ? parseUnifiedDiff(activeVersionDetail.cssDiff) : []
  );

  function formatDate(isoStr: string): string {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoStr;
    }
  }

  function handleConfirmRestore(version: CvVersion) {
    onRestoreVersion(version);
    confirmingRestoreId = null;
  }

  function handleCopy(content: string, label: string) {
    navigator.clipboard.writeText(content);
    copyFeedback = `Copied ${label}!`;
    setTimeout(() => {
      copyFeedback = null;
    }, 2000);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    }
  }

  function getLinePrefix(type: string): string {
    if (type === "add") return "+";
    if (type === "delete") return "-";
    if (type === "hunk") return "@@";
    return " ";
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
  <div class="drawer-backdrop" onclick={onClose} role="presentation">
    <div
      class="drawer-panel"
      onclick={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Version History"
    >
      <!-- Drawer Header -->
      <div class="drawer-header">
        <div class="drawer-title-group">
          <span class="drawer-icon">🕒</span>
          <div>
            <h2 class="drawer-title">Version History</h2>
            <span class="version-counter">{versions.length} snapshots in SQLite</span>
          </div>
        </div>
        <button class="close-btn" onclick={onClose} aria-label="Close drawer">✕</button>
      </div>

      <!-- Working Copy Unsaved Status Card -->
      {#if dirtyState.isDirty}
        <div class="working-copy-banner">
          <div class="banner-info">
            <span class="pulse-dot">●</span>
            <div class="banner-text">
              <strong>Unsaved Working Copy Changes</strong>
              <div class="banner-subtext">
                {#if dirtyState.adocDirty}
                  <span class="stat-pill">cv.adoc +{dirtyState.adocDiff.additions}/-{dirtyState.adocDiff.deletions}</span>
                {/if}
                {#if dirtyState.cssDirty}
                  <span class="stat-pill">styles.css +{dirtyState.cssDiff.additions}/-{dirtyState.cssDiff.deletions}</span>
                {/if}
              </div>
            </div>
          </div>
          <button class="btn btn-primary btn-sm" onclick={onOpenSaveModal}>
            💾 Save Version
          </button>
        </div>
      {/if}

      <!-- Main Content Split: List on Left, Diff Detail on Right -->
      <div class="drawer-body">
        <!-- Versions Timeline List -->
        <div class="versions-list-pane">
          <div class="pane-header-label">Snapshots Timeline</div>
          {#if versions.length === 0}
            <div class="empty-state">
              <span class="empty-icon">📂</span>
              <p>No version snapshots yet.</p>
              <button class="btn btn-secondary btn-sm" onclick={onOpenSaveModal}>
                Create Initial Snapshot
              </button>
            </div>
          {:else}
            <div class="versions-scroll">
              {#each versions as v (v.id)}
                <div
                  class="version-card"
                  class:active={activeVersionDetail?.id === v.id}
                  onclick={() => onSelectVersion(v.id)}
                  role="button"
                  tabindex="0"
                  onkeydown={(e) => e.key === "Enter" && onSelectVersion(v.id)}
                >
                  <div class="card-top">
                    <span class="tag-badge">{v.tag}</span>
                    <span class="card-time">{formatDate(v.createdAt)}</span>
                  </div>

                  <p class="card-message">{v.message}</p>

                  <div class="card-stats">
                    <span class="file-stat">
                      📄 adoc:
                      <span class="add">+{v.adocAdditions}</span>
                      <span class="del">-{v.adocDeletions}</span>
                    </span>
                    <span class="file-stat">
                      🎨 css:
                      <span class="add">+{v.cssAdditions}</span>
                      <span class="del">-{v.cssDeletions}</span>
                    </span>
                  </div>

                  <div class="card-actions" onclick={(e) => e.stopPropagation()} role="presentation">
                    {#if confirmingRestoreId === v.id}
                      <span class="confirm-prompt">Restore?</span>
                      <button
                        class="btn btn-danger btn-xs"
                        onclick={() => activeVersionDetail && handleConfirmRestore(activeVersionDetail)}
                      >
                        Yes, Restore
                      </button>
                      <button
                        class="btn btn-secondary btn-xs"
                        onclick={() => (confirmingRestoreId = null)}
                      >
                        Cancel
                      </button>
                    {:else}
                      <button
                        class="btn-text"
                        onclick={() => {
                          onSelectVersion(v.id);
                          confirmingRestoreId = v.id;
                        }}
                        title="Restore working files to this snapshot"
                      >
                        ↺ Restore
                      </button>
                      <button
                        class="btn-text danger"
                        onclick={() => onDeleteVersion(v.id)}
                        title="Delete snapshot"
                      >
                        🗑️ Delete
                      </button>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <!-- Detail & Diff Pane -->
        <div class="version-detail-pane">
          {#if isLoadingDetail}
            <div class="loading-state">
              <span class="spinner">⏳</span> Loading snapshot details...
            </div>
          {:else if activeVersionDetail}
            <div class="detail-header">
              <div class="detail-meta">
                <div class="detail-tag-row">
                  <span class="tag-badge large">{activeVersionDetail.tag}</span>
                  <span class="detail-date">{formatDate(activeVersionDetail.createdAt)}</span>
                </div>
                <h4 class="detail-message">{activeVersionDetail.message}</h4>
              </div>

              <div class="detail-actions">
                {#if copyFeedback}
                  <span class="feedback-badge">{copyFeedback}</span>
                {/if}
                <button
                  class="btn btn-secondary btn-sm"
                  onclick={() =>
                    handleCopy(
                      diffSubTab === "adoc-raw" || diffSubTab === "adoc-diff"
                        ? activeVersionDetail.adocContent
                        : activeVersionDetail.cssContent,
                      diffSubTab.startsWith("adoc") ? "cv.adoc" : "styles.css"
                    )}
                >
                  📋 Copy Content
                </button>
                <button
                  class="btn btn-primary btn-sm"
                  onclick={() => handleConfirmRestore(activeVersionDetail)}
                  title="Overwrite current working copy with this snapshot"
                >
                  ↺ Restore Snapshot
                </button>
              </div>
            </div>

            <!-- Subtabs for Diff & Raw Views -->
            <div class="detail-tabs">
              <button
                class="subtab-btn"
                class:active={diffSubTab === "adoc-diff"}
                onclick={() => (diffSubTab = "adoc-diff")}
              >
                📄 cv.adoc Git Diff
                <span class="tab-diff-stats">
                  (+{activeVersionDetail.adocAdditions}/-{activeVersionDetail.adocDeletions})
                </span>
              </button>
              <button
                class="subtab-btn"
                class:active={diffSubTab === "css-diff"}
                onclick={() => (diffSubTab = "css-diff")}
              >
                🎨 styles.css Git Diff
                <span class="tab-diff-stats">
                  (+{activeVersionDetail.cssAdditions}/-{activeVersionDetail.cssDeletions})
                </span>
              </button>
              <button
                class="subtab-btn"
                class:active={diffSubTab === "adoc-raw"}
                onclick={() => (diffSubTab = "adoc-raw")}
              >
                📄 Raw cv.adoc
              </button>
              <button
                class="subtab-btn"
                class:active={diffSubTab === "css-raw"}
                onclick={() => (diffSubTab = "css-raw")}
              >
                🎨 Raw styles.css
              </button>
            </div>

            <!-- Tab Content Viewport -->
            <div class="diff-viewport">
              {#if diffSubTab === "adoc-diff"}
                {#if parsedAdocDiff.length === 0}
                  <div class="empty-diff-msg">No changes in cv.adoc for this snapshot.</div>
                {:else}
                  <div class="diff-table">
                    {#each parsedAdocDiff as line, idx (idx)}
                      <div class="diff-row {line.type}">
                        <div class="line-num old">{line.oldLineNumber ?? ""}</div>
                        <div class="line-num new">{line.newLineNumber ?? ""}</div>
                        <div class="line-prefix">{getLinePrefix(line.type)}</div>
                        <div class="line-content">{line.content}</div>
                      </div>
                    {/each}
                  </div>
                {/if}
              {:else if diffSubTab === "css-diff"}
                {#if parsedCssDiff.length === 0}
                  <div class="empty-diff-msg">No changes in styles.css for this snapshot.</div>
                {:else}
                  <div class="diff-table">
                    {#each parsedCssDiff as line, idx (idx)}
                      <div class="diff-row {line.type}">
                        <div class="line-num old">{line.oldLineNumber ?? ""}</div>
                        <div class="line-num new">{line.newLineNumber ?? ""}</div>
                        <div class="line-prefix">{getLinePrefix(line.type)}</div>
                        <div class="line-content">{line.content}</div>
                      </div>
                    {/each}
                  </div>
                {/if}
              {:else if diffSubTab === "adoc-raw"}
                <pre class="raw-code"><code>{activeVersionDetail.adocContent}</code></pre>
              {:else if diffSubTab === "css-raw"}
                <pre class="raw-code"><code>{activeVersionDetail.cssContent}</code></pre>
              {/if}
            </div>
          {:else}
            <div class="no-selection-state">
              <span class="icon">👈</span> Select a version from the timeline on the left to inspect its diff and snapshot details.
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(4px);
    display: flex;
    justify-content: flex-end;
    z-index: 900;
    animation: fadeIn 0.2s ease-out;
  }

  .drawer-panel {
    background: #0f172a;
    border-left: 1px solid #334155;
    width: 92vw;
    max-width: 1100px;
    height: 100vh;
    display: flex;
    flex-direction: column;
    box-shadow: -10px 0 30px rgba(0, 0, 0, 0.6);
    animation: slideInRight 0.22s ease-out;
    overflow: hidden;
  }

  .drawer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 20px;
    background: #1e293b;
    border-bottom: 1px solid #334155;
  }

  .drawer-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .drawer-icon {
    font-size: 22px;
  }

  .drawer-title {
    font-size: 16px;
    font-weight: 600;
    color: #f9fafb;
    margin: 0;
  }

  .version-counter {
    font-size: 11px;
    color: #94a3b8;
  }

  .close-btn {
    background: transparent;
    border: none;
    color: #94a3b8;
    font-size: 20px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
    transition: all 0.15s;
  }

  .close-btn:hover {
    color: #f9fafb;
    background: rgba(255, 255, 255, 0.1);
  }

  .working-copy-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 20px;
    background: linear-gradient(90deg, rgba(245, 158, 11, 0.15), rgba(99, 102, 241, 0.1));
    border-bottom: 1px solid rgba(245, 158, 11, 0.3);
  }

  .banner-info {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .pulse-dot {
    color: #f59e0b;
    font-size: 14px;
    animation: pulse 1.5s infinite;
  }

  .banner-text {
    font-size: 12px;
    color: #f9fafb;
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .banner-subtext {
    display: flex;
    gap: 8px;
  }

  .stat-pill {
    background: rgba(0, 0, 0, 0.3);
    padding: 2px 8px;
    border-radius: 4px;
    font-family: monospace;
    font-size: 11px;
    color: #fbbf24;
  }

  .drawer-body {
    display: flex;
    flex: 1;
    overflow: hidden;
  }

  /* List Pane */
  .versions-list-pane {
    width: 320px;
    min-width: 300px;
    border-right: 1px solid #334155;
    background: #0f172a;
    display: flex;
    flex-direction: column;
  }

  .pane-header-label {
    padding: 10px 16px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
    border-bottom: 1px solid #1e293b;
  }

  .versions-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 250px;
    color: #64748b;
    gap: 12px;
    text-align: center;
    padding: 20px;
  }

  .empty-icon {
    font-size: 32px;
    opacity: 0.5;
  }

  .version-card {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 12px;
    cursor: pointer;
    transition: all 0.15s ease-in-out;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .version-card:hover {
    background: #273549;
    border-color: #6366f1;
  }

  .version-card.active {
    background: rgba(99, 102, 241, 0.15);
    border-color: #6366f1;
    box-shadow: 0 0 12px rgba(99, 102, 241, 0.25);
  }

  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .tag-badge {
    background: #312e81;
    color: #a5b4fc;
    font-family: monospace;
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 4px;
    border: 1px solid #4338ca;
  }

  .tag-badge.large {
    font-size: 13px;
    padding: 4px 10px;
  }

  .card-time {
    font-size: 11px;
    color: #94a3b8;
  }

  .card-message {
    font-size: 13px;
    color: #f1f5f9;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .card-stats {
    display: flex;
    gap: 10px;
    font-size: 11px;
    font-family: monospace;
    color: #94a3b8;
  }

  .card-stats .add {
    color: #10b981;
  }

  .card-stats .del {
    color: #ef4444;
  }

  .card-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 4px;
    padding-top: 6px;
    border-top: 1px solid rgba(255, 255, 255, 0.05);
  }

  .confirm-prompt {
    font-size: 11px;
    color: #f59e0b;
    font-weight: 600;
  }

  .btn-text {
    background: none;
    border: none;
    color: #94a3b8;
    font-size: 11px;
    cursor: pointer;
    padding: 2px 4px;
    transition: color 0.15s;
  }

  .btn-text:hover {
    color: #a5b4fc;
  }

  .btn-text.danger:hover {
    color: #f87171;
  }

  /* Detail Pane */
  .version-detail-pane {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: #0b0f19;
    overflow: hidden;
  }

  .loading-state,
  .no-selection-state {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: #64748b;
    font-size: 14px;
    gap: 8px;
  }

  .detail-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    background: #111827;
    border-bottom: 1px solid #1f2937;
    gap: 16px;
  }

  .detail-tag-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .detail-date {
    font-size: 12px;
    color: #94a3b8;
  }

  .detail-message {
    font-size: 14px;
    font-weight: 500;
    color: #f9fafb;
    margin: 4px 0 0 0;
  }

  .detail-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .feedback-badge {
    font-size: 11px;
    background: rgba(16, 185, 129, 0.2);
    color: #10b981;
    border: 1px solid rgba(16, 185, 129, 0.3);
    padding: 3px 8px;
    border-radius: 4px;
  }

  .detail-tabs {
    display: flex;
    gap: 6px;
    background: #111827;
    padding: 8px 16px;
    border-bottom: 1px solid #1f2937;
  }

  .subtab-btn {
    background: transparent;
    border: 1px solid transparent;
    color: #94a3b8;
    font-size: 12px;
    font-weight: 500;
    padding: 6px 12px;
    border-radius: 6px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all 0.15s;
  }

  .subtab-btn:hover {
    color: #f9fafb;
    background: rgba(255, 255, 255, 0.05);
  }

  .subtab-btn.active {
    background: #1e293b;
    color: #f9fafb;
    border-color: #374151;
  }

  .tab-diff-stats {
    font-family: monospace;
    font-size: 10px;
    color: #64748b;
  }

  /* Diff Viewport */
  .diff-viewport {
    flex: 1;
    overflow: auto;
    background: #0d1117;
    font-family: "JetBrains Mono", Consolas, Menlo, Monaco, monospace;
    font-size: 12px;
  }

  .empty-diff-msg {
    padding: 40px;
    text-align: center;
    color: #64748b;
    font-size: 13px;
  }

  .diff-table {
    display: flex;
    flex-direction: column;
    min-width: 100%;
  }

  .diff-row {
    display: flex;
    align-items: stretch;
    line-height: 19px;
    white-space: pre-wrap;
    word-break: break-all;
  }

  .diff-row.header {
    background: rgba(99, 102, 241, 0.1);
    color: #818cf8;
    font-weight: bold;
    padding: 2px 10px;
  }

  .diff-row.hunk {
    background: rgba(56, 189, 248, 0.12);
    color: #38bdf8;
    padding: 2px 10px;
  }

  .diff-row.add {
    background: rgba(16, 185, 129, 0.15);
    color: #a7f3d0;
  }

  .diff-row.delete {
    background: rgba(239, 68, 68, 0.18);
    color: #fecaca;
  }

  .diff-row.normal {
    color: #cbd5e1;
  }

  .diff-row:hover {
    filter: brightness(1.15);
  }

  .line-num {
    width: 44px;
    min-width: 44px;
    text-align: right;
    padding-right: 8px;
    color: #475569;
    user-select: none;
    font-size: 11px;
    border-right: 1px solid rgba(255, 255, 255, 0.05);
  }

  .line-prefix {
    width: 20px;
    min-width: 20px;
    text-align: center;
    user-select: none;
    font-weight: bold;
  }

  .line-content {
    flex: 1;
    padding-left: 6px;
    padding-right: 12px;
  }

  .raw-code {
    margin: 0;
    padding: 16px;
    color: #e2e8f0;
    font-family: inherit;
    line-height: 1.5;
    tab-size: 2;
  }

  /* Utility Buttons */
  .btn-xs {
    padding: 2px 8px;
    font-size: 11px;
  }

  .btn-sm {
    padding: 5px 12px;
    font-size: 12px;
  }

  .btn-danger {
    background: #dc2626;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-weight: 500;
  }

  .btn-danger:hover {
    background: #b91c1c;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes slideInRight {
    from { transform: translateX(100%); }
    to { transform: translateX(0); }
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }
</style>
