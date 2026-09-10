import app from "./app.js";

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.listen(PORT, () => {
  console.log(`\n🚀 SmartCV Web Dashboard & API running at http://localhost:${PORT}`);
  console.log(`🤖 Connected to local Ollama model (${process.env.OLLAMA_MODEL || "qwen2.5-coder:14b"})`);
  console.log(`🎙️ Voice Coach & Interactive Timeline active.\n`);
});
