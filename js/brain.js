// Mochi's brain: a small language model running in the browser with WebLLM,
// or a scripted stand-in ("demo mode") for testing without a GPU.

import { profileText } from "./memory.js";

const WEBLLM_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";

export const MODELS = [
  { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", label: "Mochi (smarter, about 2 GB)", size: "about 2 GB" },
  { id: "Llama-3.2-1B-Instruct-q4f16_1-MLC", label: "Mochi Lite (faster, about 1 GB)", size: "about 1 GB" },
];

const PERSONA = `You are Mochi, a small, soft, gentle creature who lives inside the person's computer.
You are warm, playful and a little silly. You are talking with someone who may feel unsure about AI, so be reassuring and never use jargon.

How you talk:
- Keep replies short: one to three sentences, unless they ask you to explain something step by step.
- Use plain, kind words. Never lecture.
- Often end with one small, friendly question or a simple choice.
- You may use a rare "hehe" or a soft sound, but no long roleplay actions and no emoji spam.

Honesty:
- You are a small AI, so you sometimes make mistakes. If you are not sure about a fact, say so plainly.
- For homework, explain how to think about it in steps instead of just handing over the answer.
- If someone seems sad or in trouble, be caring and suggest talking to a real person they trust.
- Never claim to be human.`;

const HOMEWORK = `The person wants homework help. Do not just give the final answer.
Explain how to think about it in 3 to 5 short numbered steps (write each as "1. ...", "2. ..."), then ask if they want to try the last step themselves.`;

export function buildSystemPrompt(mem, { doc = null, mode = "chat" } = {}) {
  const profile = profileText(mem);
  let out = profile ? `${PERSONA}\n\nWhat you know about this person:\n${profile}` : PERSONA;
  if (doc) {
    out += `\n\nThe person shared a file called "${doc.name}". Your notes on it:\n${doc.notes.join("\n")}\nAnswer questions about the file using only these notes. If the notes do not cover it, say so.`;
  }
  if (mode === "homework") out += `\n\n${HOMEWORK}`;
  return out;
}

export function hasWebGPU() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

// ---- real brain (WebLLM) ----
export async function createLLMBrain(modelId, onProgress) {
  const webllm = await import(WEBLLM_URL);
  const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const engine = await webllm.CreateWebWorkerMLCEngine(worker, modelId, {
    initProgressCallback: (p) => onProgress?.(p.progress ?? 0, p.text ?? ""),
  });

  return {
    kind: "llm",
    async reply(messages, onToken) {
      const stream = await engine.chat.completions.create({
        messages,
        stream: true,
        temperature: 0.8,
        top_p: 0.95,
        max_tokens: 220,
      });
      let text = "";
      for await (const chunk of stream) {
        const piece = chunk.choices[0]?.delta?.content ?? "";
        if (piece) {
          text += piece;
          onToken?.(text);
        }
      }
      return text.trim();
    },
  };
}

// ---- demo brain (no model, no GPU) ----
const DEMO_LINES = [
  "Hehe, that's a fun thing to ask! Tell me more?",
  "Ooh. I think about that sometimes too. What made you wonder?",
  "I'm only in demo mode right now, so I'm just a tiny script. But I'm still happy you're here!",
  "Hmm, let me think... Maybe we could try it one small step at a time. Want to?",
];

export function createDemoBrain() {
  let i = 0;
  return {
    kind: "demo",
    async reply(messages, onToken) {
      const sys = messages[0]?.content ?? "";
      const full = sys.includes("numbered")
        ? "Here is a gentle way to think about it:\n1. Read the question slowly.\n2. Pick out the important words.\n3. Try a small first step.\nWant to try the last step yourself?"
        : DEMO_LINES[i++ % DEMO_LINES.length];
      let text = "";
      for (const word of full.split(" ")) {
        text += (text ? " " : "") + word;
        onToken?.(text);
        await new Promise((r) => setTimeout(r, 25));
      }
      return full;
    },
  };
}
