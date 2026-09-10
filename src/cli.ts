import readline from "readline";
import { generateText } from "ai";
import { ollama } from "ollama-ai-provider";
import { SYSTEM_PROMPT } from "./agent/persona.js";
import { logAchievementTool, queryTimelineTool, generateCVTool } from "./agent/tools.js";
import { speak, transcribeAudio } from "./agent/audio.js";
import record from "node-record-lpcm16";
import fs from "fs";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function recordVoiceCLI(): Promise<string> {
  const audioFile = "./temp_prompt.wav";
  const fileStream = fs.createWriteStream(audioFile, { encoding: "binary" });

  console.log("\n[🎙️ Recording audio... Press ENTER to stop recording]");
  const recording = record.record({ sampleRate: 16000, threshold: 0 });
  recording.stream().pipe(fileStream);

  await new Promise((resolve) => rl.once("line", resolve));
  recording.stop();

  console.log("[⏳ Transcribing audio...]");
  return await transcribeAudio(audioFile);
}

export async function runCLI() {
  console.log("\n=======================================================");
  console.log("⚡ SmartCV CLI - Local AI Voice & Text Career Journal");
  console.log("=======================================================\n");

  const initialGreeting = "Hey! What concrete project or accomplishment did you work on today?";
  console.log(`Agent: "${initialGreeting}"`);
  await speak(initialGreeting);

  const messages: any[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  const modelName = process.env.OLLAMA_MODEL || "qwen2.5-coder:14b";

  while (true) {
    console.log('\nOptions:');
    console.log('  1. Press ENTER to start voice recording');
    console.log('  2. Type your text input directly');
    console.log('  3. Type "exit" to quit\n');

    const input = await new Promise<string>((res) => rl.question("Your input > ", res));
    const trimmed = input.trim();

    if (trimmed.toLowerCase() === "exit") {
      console.log("\nGoodbye! SmartCV session saved.");
      break;
    }

    let userMessage = trimmed;

    if (!userMessage) {
      // Record voice
      userMessage = await recordVoiceCLI();
      if (!userMessage) {
        console.log("No speech transcribed. Try typing your message.");
        continue;
      }
      console.log(`\n[Transcribed Audio]: "${userMessage}"`);
    }

    messages.push({ role: "user", content: userMessage });

    try {
      const response = await (generateText as any)({
        model: ollama(modelName) as any,
        tools: {
          logAchievement: logAchievementTool,
          queryTimeline: queryTimelineTool,
          generateCV: generateCVTool,
        },
        maxSteps: 3,
        messages,
      });

      console.log(`\nAgent: ${response.text}`);
      messages.push({ role: "assistant", content: response.text });

      await speak(response.text);
    } catch (err: any) {
      console.error("\n❌ Error communicating with Ollama model:", err.message || err);
    }
  }

  rl.close();
  process.exit(0);
}
