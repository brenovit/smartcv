# AGENTS.md

Welcome agent! This file outlines the system architecture, goals, tech stack, codebase layout, standards, and workflow instructions for AI agents working in this repository.

---

## 🎯 Project Overview & Vision
**SmartCV** is a local-first, self-hosted career journal and interactive resume builder. 
It enables professionals to record achievements via voice or text, organizes their work history into a structured timeline database, and generates tailored CVs, cover letters, and LinkedIn updates.

---

## 🚀 Key Goals
1. **Local-First & Private:** Run inference locally via Ollama with zero reliance on cloud APIs for privacy.
2. **Interactive Journaling:** Interview the user using a sharp, proactive career scribe persona to extract accomplishments using Google's **XYZ formula** (*"Accomplished X, measured by Y, by doing Z"*).
3. **Structured Storage:** Maintain a normalized SQLite career timeline database with capabilities to scale to PostgreSQL.
4. **CV Tailoring & Export:** Import legacy CV files, tag achievements, filter by relevance, and generate targeted resumes.
5. **Voice-Enabled Interface:** Support real-time text/voice interaction with quick turnarounds.

---

## 🛠️ Technology Stack
- **Runtime & Language:** Node.js, TypeScript (ES Modules, target `ES2022`)
- **Execution / Watcher:** `tsx` (`npm run dev`, `npm start`, `npm run cli`)
- **LLM Orchestration:** Vercel AI SDK (`ai`), `ollama-ai-provider`, `zod`
- **Local LLM Engine:** Ollama (default model: `qwen2.5-coder:14b` or `llama3.1`)
- **Database Layer:** SQLite (`better-sqlite3`), Drizzle ORM (`drizzle-orm`)
- **Server & Web App:** Express.js, CORS, Vanilla HTML/CSS/JS frontend in `public/`
- **Speech Pipeline:**
  - **STT:** `node-record-lpcm16` (streaming audio capture)
  - **TTS:** `say` (Native OS voice engine) or local lightweight engines (Piper / Kokoro-TTS)

---

## 📁 Repository Structure
```
├── REVAMP.md             # Core pivot vision, AsciiDoc compiler architecture, roadmap
├── README.md             # End-user setup and project documentation
├── package.json          # Dependency manifest and npm script definitions
├── vite.config.ts        # Vite + Svelte build configuration
├── index.html            # Studio SPA entry HTML
└── src/
    ├── main.ts           # Svelte application mounting entrypoint
    ├── App.svelte        # Root Svelte component (state, tabs, compiler integration)
    ├── styles.css        # Studio design system & CSS theme variables
    ├── components/       # Svelte UI components (TopBar, EditorPane, PreviewPane, BottomDock)
    ├── compiler/         # In-browser AsciiDoc compiler (@asciidoctor/core)
    ├── editor/           # Monaco Editor adapter and language tokens
    ├── export/           # Paged.js pagination and print preview engine
    ├── templates/        # Default CV templates and printable CSS stylesheets
    └── types/            # TypeScript module declarations
```

---

## 📜 Agent Guidelines & Coding Standards

### 1. Code Style & Conventions
- **Svelte 5:** Use modern Svelte 5 runes (`$state`, `$derived`, `$props`, `$effect`).
- **TypeScript:** Use strong types everywhere. Ensure clean compilation with `npx tsc --noEmit`.
- **Editor Decoupling:** Keep editor implementations abstracted behind `EditorAdapter`.

### 2. Audio & AI Conversation Rules
- Keep agent conversational responses short, conversational, and direct (max 2 sentences for audio playback).
- Never include markdown syntax (bolding, bullet points, asterisks) in spoken outputs meant for TTS.

---

## 🧪 Verification Commands
When adding features, modifying components, or updating templates, verify your changes using:

- **Dev Server:** `npm run dev`
- **Build Verification:** `npm run build`
- **Preview Production Build:** `npm run preview`
- **Typecheck:** `npx tsc --noEmit`

