import fs from "fs";
import say from "say";

// Local Text-To-Speech output
export function speak(text: string): Promise<void> {
  return new Promise((resolve) => {
    // Clean text of markdown characters before speaking
    const cleanText = text
      .replace(/[*_#`~[\]()]/g, "")
      .replace(/\n+/g, " ")
      .trim();

    if (!cleanText) {
      resolve();
      return;
    }

    say.stop(); // Stop any overlapping speech
    say.speak(cleanText, undefined, 1.0, () => resolve());
  });
}

// Local Whisper Speech-To-Text transcription wrapper
export async function transcribeAudio(filePath: string): Promise<string> {
  if (!fs.existsSync(filePath)) {
    return "";
  }

  const formData = new FormData();
  const fileBlob = new Blob([fs.readFileSync(filePath)]);
  formData.append("file", fileBlob, "audio.wav");
  formData.append("model", "whisper-1");

  try {
    const res = await fetch("http://localhost:8000/v1/audio/transcriptions", {
      method: "POST",
      body: formData,
    });
    const data = (await res.json()) as { text?: string };
    return data.text?.trim() || "";
  } catch (error) {
    console.error("Whisper endpoint offline (port 8000). Fallback to standard input.");
    return "";
  }
}
