<script lang="ts">
  import { renderPagedCv } from "../export/pagedExporter";
  import { PAGED_PREVIEW_STYLES } from "../export/pagedStyles";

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

  async function updateIframe() {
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

    if (isPagedMode) {
      try {
        doc.open();
        doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    ${PAGED_PREVIEW_STYLES}
    ${cssContent}
  </style>
</head>
<body style="background: #0b0f19; margin: 0; padding: 20px 0;">
  <div id="paged-output-root"></div>
</body>
</html>`);
        doc.close();

        const outputRoot = doc.getElementById("paged-output-root");
        if (outputRoot) {
          await renderPagedCv(compiledHtml, cssContent, outputRoot);
        }
      } catch (pagedErr: any) {
        if (currentPass !== renderPass) return;
        console.warn("Paged.js preview fallback:", pagedErr);
        doc.open();
        doc.write(`<!DOCTYPE html><html><head><style>${cssContent}</style></head><body style="background: #ffffff; margin: 0;">${compiledHtml}</body></html>`);
        doc.close();
      }
    } else {
      doc.open();
      doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    ${cssContent}
  </style>
</head>
<body style="background: #ffffff; margin: 0;">
  ${compiledHtml}
</body>
</html>`);
      doc.close();
    }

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
