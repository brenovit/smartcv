# Project Pivot: Voice-Driven Live AsciiDoc CV Studio ("SmartCV Studio")

## 1. Project Vision & Architecture Shift
We are pivoting away from storing isolated CV snippets in a database schema. Instead, we are building a document-first, live-compiling CV editor powered by AsciiDoc, CSS themes, and a voice-driven AI co-pilot.

The core application treats the resume as code:
- Primary document: `cv.adoc` (AsciiDoc raw content)
- Styling document: `styles.css` / template configs
- Real-time compiler: `@asciidoctor/core` for in-browser live HTML preview, and `asciidoctor-web-pdf` for deterministic, print-perfect PDF exports.
- Multi-file versioning: A snapshot engine to commit both content and styling into version history.

## 2. Target UI Layout & User Experience
The interface must be lightweight, responsive, and distraction-free:

+-----------------------------------------------------------------------+
|  Top Bar: [File Tabs: cv.adoc | styles.css] [Save Version] [Export PDF]|
+-----------------------------------+-----------------------------------+
|  Left Pane: Raw Editor            |  Right Pane: Live Preview         |
|  - Monaco / CodeMirror editor     |  - Rendered HTML/CSS viewport     |
|  - Full manual edit access        |  - Instant DOM updates on change  |
|  - Highlight lines changed by AI  |  - Print pagination simulation    |
+-----------------------------------+-----------------------------------+
|  Bottom Dock: Voice & Copilot Interaction Drawer                      |
|  - [🎙️ Mic Button] [Chat Input Field] [Send]                          |
|  - Real-time voice coaching & text command interface                  |
|  - Shows diff confirmation before/after applying AI changes           |
+-----------------------------------------------------------------------+

User Tiers:

Standard Users: Focus entirely on voice/chat commands, viewing the raw text, and monitoring the live preview.

Advanced Users: Can switch tabs to directly customize CSS stylesheets and layout templates.

## 3. Technology Stack Requirements
Framework: Svelte 5 + Vite + TypeScript.

AsciiDoc Engine:
- Client preview: `@asciidoctor/core` compiles `cv.adoc` + `styles.css` directly to HTML in an isolated iframe for zero-latency preview.
- Export engine: Backend runner wrapping `asciidoctor-web-pdf` (via Puppeteer) for pixel-perfect PDF export.

Code Editor: Monaco Editor with AsciiDoc syntax highlighting wrapped behind an `EditorAdapter` interface.

AI Agent Pipeline:
- Vercel AI SDK or native TypeScript LLM provider.
- Tools for the agent: `updateDocumentSection`, `modifyStyleRule`, and `proposeFullDiff`.
- System persona: Acts as an executive resume editor applying STAR/Google XYZ formulas directly into AsciiDoc blocks.

Voice Layer: Browser Web Audio API / MediaRecorder streaming to a local Whisper endpoint, returning text prompts directly to the agent.

Persistence: Local SQLite or browser-backed IndexedDB / localStorage storing file trees, versions, and diff snapshots.

## 4. Phased Implementation Roadmap
### Phase 1: Minimal Two-Pane Compiler (Core Milestone) - [COMPLETED]
- Set up clean split-screen UI: Editor on the left, live AsciiDoc preview on the right built with modular Svelte 5 components (`TopBar`, `EditorPane`, `PreviewPane`, `BottomDock`).
- Wire `@asciidoctor/core` to recompile `cv.adoc` in real time as the user types with debouncing.
- Provide a default, professional CV template (`cv.adoc` + print-ready `styles.css`).
- Built-in multi-file tab switching (`cv.adoc` / `styles.css`), draggable resize gutter, and A4 print sheet guide mode.

### Phase 2: PDF Export Pipeline - [COMPLETED]
- Integrated client-side printing and deterministic PDF export pipeline with CSS Paged Media (`@media print` & Paged A4 simulation).
- Added a primary **Print** button to the header with automatic switch-to-paged-mode preparation before triggering the browser's print/PDF dialog.

### Phase 3: AI Document Mutation Agent - [COMPLETED]
- Introduce the bottom chat bar with expandable AI Copilot drawer.
- Connect directly to local LLM server (Ollama / LM Studio) with live status detection.
- Provide tools to the LLM that read the active file (`cv.adoc` or `styles.css`), pinpoint target sections (e.g., Experience, Skills, Lead, Style rules), and apply surgical string or block replacements.
- Display visual diff confirmation cards with one-click **[✓ Apply Changes]** and **[✕ Discard]** actions.
- Automatically recompile AsciiDoc and re-render the preview pane upon applying document mutations.

### Phase 4: Voice Loop & Audio Interaction - [COMPLETED]
- Integrated one-click audio record button (🎙️) with real-time audio visualization using Web Audio API (`AudioContext` + `AnalyserNode`).
- Built modular `AudioRecorder` with 16kHz mono WAV encoding for universal local Whisper API endpoint compatibility (`Ollama`, `whisper.cpp`, `faster-whisper`, `LM Studio`).
- Supported real-time `WebSpeechRecognition` streaming fallback with instant interim transcript previews.
- **Voice Activity & Silence Detection (VAD)**: Configurable auto-send silence timeout (1s–5s, default 3s) with visual countdown meter.
- **Continuous Hands-Free Mic Mode**: Microphone stays active for continuous conversation without needing to click each time.
- **Voice Actions & Intent Parsing**: Hands-free voice commands to automatically accept ("accept", "apply", "looks good"), reject ("reject", "discard", "cancel"), or request modifications ("change...", "update...").
- Added concise text-to-speech audio feedback (`SpeechSynthesizer`) compliant with max-2-sentence conversational guidelines.
- Configurable Voice & Whisper settings modal for silence timer, continuous listening, STT endpoints, speech speed, voice choices, and auto-speak toggle.

### Phase 5: Multi-File Tab Management & Version History - [COMPLETED]
- **Multi-File Tab Management**:
  - Full tab switching between `cv.adoc` (AsciiDoc resume content) and `styles.css` (custom design stylesheet) with automatic Monaco Editor language mode switching (`asciidoc` / `css`).
  - Real-time unsaved changes / dirty state tracking (`●` dot indicator) on file tabs and the Save Version action button.
- **SQLite Database Persistence (`career.db`)**:
  - Implemented server-side SQLite storage engine (`server/versionDb.ts`) using `better-sqlite3` persisting to `career.db` in `cv_versions` table.
  - Attached custom Vite middleware plugin (`server/versionPlugin.ts`) serving `/api/versions` (list, detail, create, delete, latest).
  - Resilient client-side fallback storage (`src/versioning/versionService.ts`) with automatic local sync.
- **Git-Style Unified Diff Engine (`src/versioning/diffEngine.ts`)**:
  - Calculates line-by-line unified diffs with standard hunk headers (`@@ -old,count +new,count @@`), additions (`+`), and deletions (`-`).
  - Computes additions/deletions statistics per file (`cv.adoc` and `styles.css`).
  - Structured diff parser for color-coded, line-numbered visual diff rendering.
- **Save Version Modal (`src/components/SaveVersionModal.svelte`)**:
  - One-click and keyboard shortcut (`Cmd+S` / `Ctrl+S`) snapshot modal.
  - Auto-suggests version tags (e.g., `v1.0`, `v1.1`), displays real-time diff preview stats, and supports custom commit messages.
- **Version History Drawer (`src/components/VersionHistoryDrawer.svelte`)**:
  - Slide-over timeline drawer showing all saved snapshots with timestamp, commit message, and file change pills.
  - Interactive multi-tab diff viewer (`cv.adoc Git Diff`, `styles.css Git Diff`, `Raw cv.adoc`, `Raw styles.css`).
  - One-click **[↺ Restore Snapshot]** reverting both content and styling with live preview recompilation.
  - Delete and clipboard copy actions.
- **Voice Loop & Hands-Free Integration**:
  - Voice commands to open the save modal ("save version", "save snapshot") or open history ("show history", "version history").