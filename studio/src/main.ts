import { MonacoEditorAdapter } from "./editor/monacoAdapter";
import { AsciiDocCompiler } from "./compiler/asciidoc";
import { DEFAULT_CV } from "./templates/defaultCv";
import { DEFAULT_STYLES } from "./templates/defaultStyles";

// State model
interface StudioState {
  currentTab: "adoc" | "css";
  adocContent: string;
  cssContent: string;
  isA4Mode: boolean;
}

const state: StudioState = {
  currentTab: "adoc",
  adocContent: localStorage.getItem("smartcv_adoc") || DEFAULT_CV,
  cssContent: localStorage.getItem("smartcv_css") || DEFAULT_STYLES,
  isA4Mode: false,
};

// DOM references
const editorContainer = document.getElementById("editorContainer") as HTMLElement;
const previewFrame = document.getElementById("previewFrame") as HTMLIFrameElement;
const previewSheet = document.getElementById("previewSheet") as HTMLElement;
const compileStatus = document.getElementById("compileStatus") as HTMLElement;
const tabDocBtn = document.getElementById("tabDoc") as HTMLButtonElement;
const tabCssBtn = document.getElementById("tabCss") as HTMLButtonElement;
const activeFileName = document.getElementById("activeFileName") as HTMLElement;
const charCount = document.getElementById("charCount") as HTMLElement;
const lineCount = document.getElementById("lineCount") as HTMLElement;
const btnA4Guide = document.getElementById("btnA4Guide") as HTMLButtonElement;
const btnPrint = document.getElementById("btnPrint") as HTMLButtonElement;
const btnRefresh = document.getElementById("btnRefresh") as HTMLButtonElement;
const btnExportPdf = document.getElementById("btnExportPdf") as HTMLButtonElement;
const btnSaveVersion = document.getElementById("btnSaveVersion") as HTMLButtonElement;
const btnVoiceRecord = document.getElementById("btnVoiceRecord") as HTMLButtonElement;
const btnSendPrompt = document.getElementById("btnSendPrompt") as HTMLButtonElement;
const promptInput = document.getElementById("promptInput") as HTMLInputElement;

// Compiler instance
const compiler = new AsciiDocCompiler();

// Initialize Editor Adapter (Monaco wrapped behind Adapter)
let editor = new MonacoEditorAdapter(
  editorContainer,
  state.adocContent,
  "asciidoc"
);

// Update document stats
function updateStats(text: string) {
  charCount.textContent = `${text.length.toLocaleString()} chars`;
  const lines = text.split("\n").length;
  lineCount.textContent = `${lines.toLocaleString()} lines`;
}

// Compile & Render into isolated preview iframe
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

async function renderPreview() {
  compileStatus.textContent = "Compiling...";
  compileStatus.classList.add("compiling");

  const { html, error } = await compiler.compile(state.adocContent);

  const fullDocumentHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    ${state.cssContent}
  </style>
</head>
<body>
  ${error ? `<div style="color: red; padding: 20px; font-family: monospace;"><h3>Compilation Error</h3><pre>${error}</pre></div>` : html}
</body>
</html>`;

  // Write content to isolated iframe
  if (previewFrame.contentWindow) {
    const doc = previewFrame.contentDocument || previewFrame.contentWindow.document;
    doc.open();
    doc.write(fullDocumentHtml);
    doc.close();

    // Auto-adjust iframe height to match content
    setTimeout(() => {
      try {
        if (doc.body) {
          const contentHeight = Math.max(doc.body.scrollHeight, 850);
          previewFrame.style.height = `${contentHeight + 40}px`;
        }
      } catch (_) {}
    }, 50);
  }

  compileStatus.textContent = "Ready";
  compileStatus.classList.remove("compiling");
}

function scheduleRender() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    renderPreview();
  }, 180);
}

// Listen to editor changes
editor.onDidChangeContent((val) => {
  if (state.currentTab === "adoc") {
    state.adocContent = val;
    localStorage.setItem("smartcv_adoc", val);
  } else {
    state.cssContent = val;
    localStorage.setItem("smartcv_css", val);
  }
  updateStats(val);
  scheduleRender();
});

// File Tab Switching
function switchTab(newTab: "adoc" | "css") {
  if (state.currentTab === newTab) return;

  // Save current value before switching
  if (state.currentTab === "adoc") {
    state.adocContent = editor.getValue();
  } else {
    state.cssContent = editor.getValue();
  }

  state.currentTab = newTab;

  // Re-create or re-configure editor for language
  editor.destroy();
  const content = newTab === "adoc" ? state.adocContent : state.cssContent;
  const lang = newTab === "adoc" ? "asciidoc" : "css";

  editor = new MonacoEditorAdapter(editorContainer, content, lang);
  editor.onDidChangeContent((val) => {
    if (state.currentTab === "adoc") {
      state.adocContent = val;
      localStorage.setItem("smartcv_adoc", val);
    } else {
      state.cssContent = val;
      localStorage.setItem("smartcv_css", val);
    }
    updateStats(val);
    scheduleRender();
  });

  if (newTab === "adoc") {
    tabDocBtn.classList.add("active");
    tabCssBtn.classList.remove("active");
    activeFileName.textContent = "cv.adoc";
  } else {
    tabDocBtn.classList.remove("active");
    tabCssBtn.classList.add("active");
    activeFileName.textContent = "styles.css";
  }

  updateStats(content);
  scheduleRender();
}

tabDocBtn.addEventListener("click", () => switchTab("adoc"));
tabCssBtn.addEventListener("click", () => switchTab("css"));

// A4 sheet toggle
btnA4Guide.addEventListener("click", () => {
  state.isA4Mode = !state.isA4Mode;
  if (state.isA4Mode) {
    previewSheet.classList.add("a4-mode");
    btnA4Guide.classList.add("active");
  } else {
    previewSheet.classList.remove("a4-mode");
    btnA4Guide.classList.remove("active");
  }
});

// Print Preview
btnPrint.addEventListener("click", () => {
  if (previewFrame.contentWindow) {
    previewFrame.contentWindow.focus();
    previewFrame.contentWindow.print();
  }
});

// Force refresh
btnRefresh.addEventListener("click", () => {
  renderPreview();
});

// Stubs for upcoming Phases 2, 4, 5
btnExportPdf.addEventListener("click", () => {
  alert("PDF Export Pipeline is scheduled for Phase 2 (asciidoctor-web-pdf)!");
});

btnSaveVersion.addEventListener("click", () => {
  alert("Multi-file version snapshots are scheduled for Phase 5!");
});

btnVoiceRecord.addEventListener("click", () => {
  alert("Local Whisper Voice Loop is scheduled for Phase 4!");
});

btnSendPrompt.addEventListener("click", () => {
  if (!promptInput.value.trim()) return;
  alert(`AI Document Mutation Agent is scheduled for Phase 3! (Instruction: "${promptInput.value}")`);
  promptInput.value = "";
});

promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    btnSendPrompt.click();
  }
});

// Draggable Split Pane Gutter
const splitGutter = document.getElementById("splitGutter") as HTMLElement;
const editorPane = document.querySelector(".editor-pane") as HTMLElement;
let isDragging = false;

splitGutter.addEventListener("mousedown", (e) => {
  isDragging = true;
  splitGutter.classList.add("dragging");
  document.body.style.cursor = "col-resize";
  document.body.style.userSelect = "none";
  e.preventDefault();
});

window.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  const containerWidth = window.innerWidth;
  const newWidth = (e.clientX / containerWidth) * 100;
  if (newWidth > 20 && newWidth < 80) {
    editorPane.style.width = `${newWidth}%`;
    editor.layout();
  }
});

window.addEventListener("mouseup", () => {
  if (isDragging) {
    isDragging = false;
    splitGutter.classList.remove("dragging");
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    editor.layout();
  }
});

window.addEventListener("resize", () => {
  editor.layout();
});

// Initial startup render
updateStats(state.adocContent);
setTimeout(() => {
  renderPreview();
  editor.layout();
}, 100);
