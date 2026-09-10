# SmartCV - Local AI Career Journal & Voice Executive CV Builder

**SmartCV** is a local-first, self-hosted career coaching agent and journal that logs your professional journey via voice or text, organizes it into a chronological SQLite database timeline, and generates executive CVs tailored with Google's XYZ format (*"Accomplished X, measured by Y, by doing Z"*).

---

## 🌟 Key Features

- **🎙️ Voice & Text AI Career Scribe**: Interact with a local AI assistant via speech or typing. Spoken responses remain under 2 sentences while digging for timeline anchors, metric impact, and technical depth.
- **🎯 Google XYZ Achievement Formatter**: Automatically parses accomplishments into Google's high-impact XYZ formula (*Accomplished X, measured by Y, by doing Z*).
- **📅 Chronological Career Journal**: Drizzle ORM + SQLite database organizing work items by company, role, timeframe, metrics, tech stack tags, and category (*Performance*, *Architecture*, *DevOps*, *Product*, *Mentorship*).
- **📄 Executive Resume Studio**: Generate, customize, copy, and download tailored Markdown executive resumes filtered by role title or category.
- **🖥️ Full-Stack Web Dashboard**: Modern dark-mode web application (glassmorphism design system, Web Speech API visualizer, category filters, interactive chat, and live CV preview).
- **💻 CLI Terminal Mode**: Native CLI interface for headless or command-line workflows.

---

## 🛠️ Stack & Architecture

- **Runtime:** Node.js with TypeScript (`tsx`)
- **AI Orchestration:** Vercel AI SDK (`ai`), `ollama-ai-provider`, `zod`
- **Local Inference:** Ollama running `qwen2.5-coder:14b` or `llama3.1`
- **Database:** SQLite via `better-sqlite3` and `drizzle-orm`
- **Voice Pipeline:** Native OS TTS (`say`) + STT (`faster-whisper-server` or Web Speech API)
- **Web App:** Express.js REST API + HTML5/CSS3/Vanilla JS Glassmorphism Dashboard

---

## 🚀 Quick Start

### 1. Prerequisites
Ensure [Ollama](https://ollama.com) is installed and running locally with your model of choice:
```bash
ollama run qwen2.5-coder:14b
```

### 2. Installation
```bash
npm install
```

### 3. Start Web Dashboard & Server
```bash
npm start
# or npm run dev
```
Open **`http://localhost:3000`** in your browser to launch the SmartCV Web Dashboard!

### 4. Terminal CLI Mode
To run in terminal CLI mode:
```bash
npm run cli
```

---

## 📂 Project Structure

```
smart-cv/
├── IDEA.md               # Original vision and system prompt rules
├── README.md             # Documentation
├── package.json          # Project configuration & npm scripts
├── tsconfig.json         # TypeScript configuration
├── career.db             # Local SQLite database
├── src/
│   ├── index.ts          # Main entry point (Web Server or CLI flag)
│   ├── cli.ts            # Interactive CLI runner
│   ├── db/               # Database schema & Drizzle ORM helpers
│   │   ├── schema.ts
│   │   └── index.ts
│   ├── agent/            # Local AI agent, system persona & tools
│   │   ├── persona.ts
│   │   ├── tools.ts
│   │   ├── cvGenerator.ts
│   │   └── audio.ts
│   └── server/           # Express REST API routes & static server
│       ├── app.ts
│       └── index.ts
└── public/               # Web Application Dashboard
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## 🛡️ License
ISC