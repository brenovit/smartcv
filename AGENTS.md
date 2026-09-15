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
├── IDEA.md               # Core vision, agent prompt specification, and architectural notes
├── README.md             # End-user setup and CLI usage documentation
├── package.json          # Dependency manifest and npm script definitions
├── career.db             # Local SQLite database instance (gitignored/untracked data)
├── import/               # Input directory for legacy CV versions (.txt, .md, .pdf)
├── public/               # Static frontend assets (dashboard, voice interface, timeline UI)
└── src/
    ├── index.ts          # Express server & API endpoints entrypoint
    ├── db.ts             # Database schema, Drizzle client, and query helpers
    └── importer/
        └── importCv.ts   # Script to parse and import CV versions into SQLite
```

---

## 📜 Agent Guidelines & Coding Standards

### 1. Code Style & Conventions
- **TypeScript:** Use strong types everywhere. Validate all external inputs/outputs using `zod`.
- **ES Modules:** Use standard ESM imports with `.js` extensions where required by node module resolution.
- **Database Operations:** Always perform database mutations through `drizzle-orm` queries in `src/db.ts` to keep schema interactions centralized.

### 2. Audio & AI Conversation Rules
- Keep agent conversational responses short, conversational, and direct (max 2 sentences for audio playback).
- Never include markdown syntax (bolding, bullet points, asterisks) in spoken outputs meant for TTS.
- Trigger tool calls (e.g., `logAchievement`) as soon as sufficient context (Role + Action + Tech + Result) is captured.

### 3. Safety & Performance
- Ensure local SQLite file handles are correctly opened and cleanly closed.
- Verify Ollama is responsive before initiating long LLM loops (`http://localhost:11434`).

---

## 🧪 Verification Commands
When adding features, modifying routes, or updating schema, verify your changes using:

- **Run Server:** `npm start`
- **Dev Mode with Hot Reload:** `npm run dev`
- **Run CLI Scribe Loop:** `npm run cli`
- **Run Importer:** `npm run import`
- **Build Verification:** `npm run build`
