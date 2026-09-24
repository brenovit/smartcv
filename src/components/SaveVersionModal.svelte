<script lang="ts">
  import type { DirtyState } from "../versioning/types";

  interface Props {
    isOpen: boolean;
    suggestedTag: string;
    dirtyState: DirtyState;
    onClose: () => void;
    onSave: (tag: string, message: string) => void;
  }

  let { isOpen, suggestedTag, dirtyState, onClose, onSave }: Props = $props();

  let tag = $state("");
  let message = $state("");
  let isSubmitting = $state(false);

  // Sync suggested tag when modal opens
  $effect(() => {
    if (isOpen) {
      tag = suggestedTag || "v1.0";
      message = "";
      isSubmitting = false;
    }
  });

  function handleSubmit(e?: Event) {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    const trimmedTag = tag.trim() || suggestedTag || "v1.0";
    const trimmedMessage = message.trim() || `Snapshot ${trimmedTag}`;

    isSubmitting = true;
    onSave(trimmedTag, trimmedMessage);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
  <div class="modal-backdrop" onclick={onClose} role="presentation">
    <div
      class="modal-card"
      onclick={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-version-title"
      tabindex="-1"
    >
      <div class="modal-header">
        <div class="modal-title-group">
          <span class="modal-icon">💾</span>
          <div>
            <h3 id="save-version-title" class="modal-title">Save Version Snapshot</h3>
            <p class="modal-subtitle">Commit current cv.adoc and styles.css to SQLite career.db</p>
          </div>
        </div>
        <button class="close-btn" onclick={onClose} aria-label="Close modal">✕</button>
      </div>

      <form onsubmit={handleSubmit} class="modal-body">
        <!-- Changes Summary -->
        <div class="changes-summary-box">
          <span class="summary-label">Detected Changes vs Latest Snapshot:</span>
          <div class="file-badges">
            <div class="file-badge">
              <span class="badge-icon">📄</span>
              <span class="badge-name">cv.adoc:</span>
              {#if dirtyState.adocDiff.hasChanges}
                <span class="stat-add">+{dirtyState.adocDiff.additions}</span>
                <span class="stat-del">-{dirtyState.adocDiff.deletions}</span>
              {:else}
                <span class="stat-clean">No changes</span>
              {/if}
            </div>

            <div class="file-badge">
              <span class="badge-icon">🎨</span>
              <span class="badge-name">styles.css:</span>
              {#if dirtyState.cssDiff.hasChanges}
                <span class="stat-add">+{dirtyState.cssDiff.additions}</span>
                <span class="stat-del">-{dirtyState.cssDiff.deletions}</span>
              {:else}
                <span class="stat-clean">No changes</span>
              {/if}
            </div>
          </div>
        </div>

        <div class="form-group">
          <label for="version-tag" class="form-label">
            Version Tag / Identifier
            <span class="label-hint">(e.g. v1.2, tailored-staff-engineer)</span>
          </label>
          <input
            id="version-tag"
            type="text"
            class="form-input"
            bind:value={tag}
            placeholder="e.g. v1.1"
            required
            autocomplete="off"
          />
        </div>

        <div class="form-group">
          <label for="version-message" class="form-label">
            Commit Message / Summary
            <span class="label-hint">(What accomplishments or styling changed?)</span>
          </label>
          <textarea
            id="version-message"
            class="form-textarea"
            bind:value={message}
            rows={3}
            placeholder="e.g. Refined Google Cloud accomplishments using STAR formula and tightened spacing"
          ></textarea>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" onclick={onClose}>
            Cancel
          </button>
          <button type="submit" class="btn btn-primary" disabled={isSubmitting}>
            <span class="btn-icon">💾</span> {isSubmitting ? "Saving..." : "Save Snapshot"}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.15s ease-out;
  }

  .modal-card {
    background: #111827;
    border: 1px solid #374151;
    border-radius: 12px;
    width: 90%;
    max-width: 520px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(99, 102, 241, 0.2);
    overflow: hidden;
    animation: slideUp 0.18s ease-out;
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    background: #1e293b;
    border-bottom: 1px solid #374151;
  }

  .modal-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .modal-icon {
    font-size: 24px;
  }

  .modal-title {
    font-size: 16px;
    font-weight: 600;
    color: #f9fafb;
    margin: 0;
  }

  .modal-subtitle {
    font-size: 12px;
    color: #9ca3af;
    margin: 2px 0 0 0;
  }

  .close-btn {
    background: transparent;
    border: none;
    color: #9ca3af;
    font-size: 18px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
    transition: all 0.15s;
  }

  .close-btn:hover {
    color: #f9fafb;
    background: rgba(255, 255, 255, 0.1);
  }

  .modal-body {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .changes-summary-box {
    background: rgba(15, 23, 42, 0.7);
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .summary-label {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #9ca3af;
    font-weight: 600;
  }

  .file-badges {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }

  .file-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #1e293b;
    border: 1px solid #374151;
    border-radius: 6px;
    padding: 4px 10px;
    font-size: 12px;
  }

  .badge-icon {
    font-size: 13px;
  }

  .badge-name {
    font-family: monospace;
    color: #e5e7eb;
    font-weight: 500;
  }

  .stat-add {
    color: #10b981;
    font-weight: 600;
    font-family: monospace;
  }

  .stat-del {
    color: #ef4444;
    font-weight: 600;
    font-family: monospace;
  }

  .stat-clean {
    color: #6b7280;
    font-size: 11px;
    font-style: italic;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .form-label {
    font-size: 13px;
    font-weight: 500;
    color: #e5e7eb;
  }

  .label-hint {
    font-size: 11px;
    color: #9ca3af;
    font-weight: normal;
  }

  .form-input,
  .form-textarea {
    background: #1e293b;
    border: 1px solid #374151;
    border-radius: 6px;
    color: #f9fafb;
    font-family: inherit;
    font-size: 13px;
    padding: 8px 12px;
    outline: none;
    transition: border-color 0.15s;
  }

  .form-input:focus,
  .form-textarea:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 8px;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
