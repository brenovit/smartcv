<script lang="ts">
  interface Props {
    isA4Mode: boolean;
    compiledHtml: string;
    errorMessage?: string;
    cssContent: string;
    onRefresh: () => void;
  }

  let { isA4Mode, compiledHtml, errorMessage = "", cssContent, onRefresh }: Props = $props();

  let iframeEl: HTMLIFrameElement | null = $state(null);

  function printDocument() {
    if (iframeEl?.contentWindow) {
      iframeEl.contentWindow.focus();
      iframeEl.contentWindow.print();
    }
  }

  function updateIframe() {
    if (!iframeEl?.contentWindow) return;

    const fullDocumentHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    ${cssContent}
  </style>
</head>
<body>
  ${errorMessage ? `<div style="color: red; padding: 20px; font-family: monospace;"><h3>Compilation Error</h3><pre>${errorMessage}</pre></div>` : compiledHtml}
</body>
</html>`;

    const doc = iframeEl.contentDocument || iframeEl.contentWindow.document;
    doc.open();
    doc.write(fullDocumentHtml);
    doc.close();

    setTimeout(() => {
      try {
        if (doc.body && iframeEl) {
          const contentHeight = Math.max(doc.body.scrollHeight, 850);
          iframeEl.style.height = `${contentHeight + 40}px`;
        }
      } catch (_) {}
    }, 50);
  }

  // Update iframe whenever compiledHtml, errorMessage, or cssContent change
  $effect(() => {
    // Read dependencies
    void compiledHtml;
    void errorMessage;
    void cssContent;
    if (iframeEl) {
      updateIframe();
    }
  });
</script>

<section class="pane preview-pane" aria-label="Preview">
  <div class="pane-header">
    <div class="pane-title">Live Preview</div>
    <div class="preview-actions">
      <button class="icon-btn" onclick={printDocument} title="Print document">🖨️ Print</button>
      <button class="icon-btn" onclick={onRefresh} title="Force refresh preview">🔄</button>
    </div>
  </div>
  <div class="preview-viewport-wrapper">
    <div class="preview-sheet" class:a4-mode={isA4Mode}>
      <iframe
        bind:this={iframeEl}
        id="previewFrame"
        title="CV Document Preview"
        sandbox="allow-same-origin allow-modals"
      ></iframe>
    </div>
  </div>
</section>
