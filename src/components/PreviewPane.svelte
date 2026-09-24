<script lang="ts">
  interface Props {
    isPagedMode: boolean;
    compiledHtml: string;
    errorMessage?: string;
    cssContent: string;
    onRefresh: () => void;
  }

  let { isPagedMode, compiledHtml, errorMessage = "", cssContent, onRefresh }: Props = $props();

  let iframeEl: HTMLIFrameElement | null = $state(null);
  let renderPass = 0;

  export function printDocument() {
    if (iframeEl?.contentWindow) {
      iframeEl.contentWindow.focus();
      iframeEl.contentWindow.print();
    }
  }

  function updateIframe() {
    if (!iframeEl?.contentWindow) return;

    const currentPass = ++renderPass;
    const doc = iframeEl.contentDocument || iframeEl.contentWindow.document;
    if (!doc) return;

    if (errorMessage) {
      doc.open();
      doc.write(`<!DOCTYPE html><html><body style="font-family: monospace; color: red; padding: 24px;"><h3>Compilation Error</h3><pre>${errorMessage}</pre></body></html>`);
      doc.close();
      return;
    }

    const pageCss = isPagedMode
      ? `
        html {
          background: #0b0f19;
          min-height: 100%;
          padding: 0;
          margin: 0;
        }
        body {
          width: 210mm;
          min-height: 297mm;
          margin: 20px auto;
          padding: 20mm 20mm;
          background: #ffffff;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
          border-radius: 3px;
          box-sizing: border-box;
        }
        @media print {
          html, body {
            background: transparent !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            width: auto !important;
            min-height: auto !important;
          }
        }
      `
      : `
        html {
          background: #ffffff;
          min-height: 100%;
        }
        body {
          max-width: 900px;
          margin: 0 auto;
          padding: 32px 40px;
          background: #ffffff;
          box-sizing: border-box;
        }
      `;

    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    ${pageCss}
    ${cssContent}
  </style>
</head>
<body>
  ${compiledHtml}
</body>
</html>`);
    doc.close();

    if (currentPass !== renderPass) return;

    setTimeout(() => {
      try {
        if (doc.body && iframeEl) {
          const contentHeight = Math.max(doc.body.scrollHeight, 950);
          iframeEl.style.height = `${contentHeight + 60}px`;
        }
      } catch (_) {}
    }, 100);
  }

  $effect(() => {
    void compiledHtml;
    void errorMessage;
    void cssContent;
    void isPagedMode;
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
    <div class="preview-sheet" class:paged-mode={isPagedMode}>
      <iframe
        bind:this={iframeEl}
        id="previewFrame"
        title="CV Document Preview"
        sandbox="allow-same-origin allow-modals"
      ></iframe>
    </div>
  </div>
</section>
