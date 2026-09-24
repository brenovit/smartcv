<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { MonacoEditorAdapter } from "../editor/monacoAdapter";

  interface Props {
    currentTab: "adoc" | "css";
    value: string;
    onChange: (newValue: string) => void;
    onResetDefault?: () => void;
  }

  let { currentTab, value, onChange, onResetDefault }: Props = $props();

  let containerEl: HTMLElement | null = $state(null);
  let adapter: MonacoEditorAdapter | null = null;
  let unsubscribeContent: (() => void) | null = null;

  let activeFileName = $derived(currentTab === "adoc" ? "cv.adoc" : "styles.css");
  let charCount = $derived(`${value.length.toLocaleString()} chars`);
  let lineCount = $derived(`${value.split("\n").length.toLocaleString()} lines`);

  function initEditor() {
    if (!containerEl) return;
    if (adapter) {
      unsubscribeContent?.();
      adapter.destroy();
    }

    const lang = currentTab === "adoc" ? "asciidoc" : "css";
    adapter = new MonacoEditorAdapter(containerEl, value, lang);

    unsubscribeContent = adapter.onDidChangeContent((newVal) => {
      onChange(newVal);
    });
  }

  onMount(() => {
    initEditor();
  });

  onDestroy(() => {
    unsubscribeContent?.();
    adapter?.destroy();
  });

  // When tab changes, reinitialize editor with appropriate language and content
  let lastTab = $state(currentTab);
  $effect(() => {
    if (currentTab !== lastTab) {
      lastTab = currentTab;
      initEditor();
    }
  });

  // Export layout and setValue methods
  export function layout() {
    adapter?.layout();
  }

  export function setValue(newVal: string) {
    adapter?.setValue(newVal);
  }
</script>

<section class="pane editor-pane" aria-label="Editor">
  <div class="pane-header">
    <div class="pane-title">{activeFileName}</div>
    <div class="editor-info">
      {#if onResetDefault}
        <button
          class="btn-reset-default"
          onclick={onResetDefault}
          title="Replace {activeFileName} with default content"
        >
          <span class="reset-icon">🔄</span> Reset to Default
        </button>
        <span class="sep">•</span>
      {/if}
      <span>{charCount}</span>
      <span class="sep">•</span>
      <span>{lineCount}</span>
    </div>
  </div>
  <div bind:this={containerEl} class="editor-viewport"></div>
</section>
