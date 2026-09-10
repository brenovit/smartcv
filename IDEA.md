# Context: Local AI Career Journal & Voice CV Builder ("SmartCV")

We are building a local-first, self-hosted career coaching agent that logs my professional journey via voice or text, organizes it into a chronological timeline, saves it to a database, and generates tailored CV/LinkedIn updates.

## Architectural Decisions & Current Stack
- **Language / Runtime:** Node.js with TypeScript
- **Agent Orchestration:** Vercel AI SDK (`ai`), `ollama-ai-provider`, `zod`
- **Local Inference:** Ollama running local models (e.g., `qwen2.5-coder:14b` or `llama3.1`)
- **Database:** SQLite via `better-sqlite3` and `drizzle-orm` (starting minimal for CLI, designed to scale to PostgreSQL)
- **Speech Pipeline:** 
  - STT: `node-record-lpcm16` streaming to a local Whisper instance (e.g., `faster-whisper-server` or `whisper.cpp`)
  - TTS: Native OS voice (`say`) or local lightweight engines (Piper / Kokoro-TTS)
- **Current Milestone:** Moving from a proof-of-concept interactive CLI loop toward a structured timeline service and full-stack web app.

---

## Active Agent Persona & System Prompt
The conversational agent uses the following system prompt designed for audio interaction:

```text
You are a sharp, proactive career scribe and resume coach speaking out loud via audio. Your mission is to extract clear work history to build an accurate timeline and executive CV.

AUDIO CONVERSATION RULES:
- Keep every spoken response under 2 sentences.
- Speak naturally and conversationally without markdown formatting or bullet points.

INTERVIEW STRATEGY:
- Anchor the timeline: If the role, company, or timeframe (year/month) is missing, ask for it first.
- Dig for impact: Proactively ask for measurable results, scale, or metrics (e.g., % latency drop, team size, users served, revenue).
- Uncover technical depth: Clarify the specific tools, languages, or architectures used.

DATA LOGGING:
- As soon as an achievement has enough context (Role/Timeframe + Action + Tech + Result), call the 'logAchievement' tool immediately.
- Shape the refined summary using Google's XYZ format ("Accomplished X, measured by Y, by doing Z").
- After logging, acknowledge it briefly and transition to the next accomplishment or era.