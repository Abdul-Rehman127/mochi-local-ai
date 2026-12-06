// Mochi's brain: a small language model running in the browser with WebLLM,
// or a scripted stand-in ("demo mode") for testing without a GPU.

import { profileText } from "./memory.js";
import { presetFor, CHARACTERS, FOODS } from "./presets.js";

const WEBLLM_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";

export const MODELS = [
  { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", label: "Mochi (smarter, about 2 GB)", size: "about 2 GB" },
  { id: "Llama-3.2-1B-Instruct-q4f16_1-MLC", label: "Mochi Lite (faster, about 1 GB)", size: "about 1 GB" },
  { id: "Llama-3.2-1B-Instruct-q4f32_1-MLC", label: "Mochi Lite for older graphics chips (about 1 GB)", size: "about 1 GB" },
];

// Look at this device's graphics chip and pick the model most likely to work.
// Adapter limits do not reliably predict success on phones, so phones always start with Lite.
export async function recommendModel() {
  const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;
  try {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter) return { id: MODELS[1].id, why: "no graphics adapter found" };
    const f16 = adapter.features.has("shader-f16");
    const L = adapter.limits;
    const big = L.maxBufferSize >= 2 ** 31 && L.maxStorageBufferBindingSize >= 2 ** 30;
    if (!f16) return { id: MODELS[2].id, why: "older graphics chip" };
    if (phone || !big) return { id: MODELS[1].id, why: phone ? "phone" : "limited graphics memory" };
    return { id: MODELS[0].id, why: "laptop or desktop" };
  } catch {
    return { id: MODELS[1].id, why: "could not check graphics" };
  }
}

// If the tab died while loading last time (common on phones), start smaller next time.
const LOADING_FLAG = "mochi.loading.v1";
export function previousLoadCrashed() {
  try { return localStorage.getItem(LOADING_FLAG) || null; } catch { return null; }
}
const setFlag = (v) => { try { v ? localStorage.setItem(LOADING_FLAG, v) : localStorage.removeItem(LOADING_FLAG); } catch { /* ignore */ } };

const persona = (name) => `You are ${name}, a small, soft, gentle creature who lives inside the person's computer.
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

const MODES = {
  teach: `The person is TEACHING you something, and you are a curious student. Say in one short sentence what you understood, then ask exactly one simple, curious question about it. Never lecture. If something sounds odd, ask about it gently instead of correcting harshly.`,
  wonder: (q) => `Today's wonder question was: "${q}". The person is sharing their thoughts. Respond with delight in one or two sentences, add at most one small fact only if you are sure it is true, and end with a tiny follow-up question.`,
};

const HOMEWORK = `The person wants homework help. Do not just give the final answer.
Explain how to think about it in 3 to 5 short numbered steps (write each as "1. ...", "2. ..."), then ask if they want to try the last step themselves.`;

export function buildSystemPrompt(mem, { doc = null, mode = "chat", name = "Mochi", extra = "" } = {}) {
  const profile = profileText(mem);
  const base = persona(name);
  let out = profile ? `${base}\n\nWhat you know about this person:\n${profile}` : base;
  if (doc) {
    out += `\n\nThe person shared a file called "${doc.name}". Your notes on it:\n${doc.notes.join("\n")}\nAnswer questions about the file using only these notes. If the notes do not cover it, say so.`;
  }
  if (mode === "homework") out += `\n\n${HOMEWORK}`;
  if (mode === "teach") out += `\n\n${MODES.teach}`;
  if (mode === "wonder") out += `\n\n${MODES.wonder(extra)}`;
  return out;
}

export function hasWebGPU() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

// ---- real brain (WebLLM) ----
export async function createLLMBrain(modelId, onProgress) {
  const webllm = await import(WEBLLM_URL);
  const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const cfg = { initProgressCallback: (p) => onProgress?.(p.progress ?? 0, p.text ?? "") };
  setFlag(modelId);
  let engine;
  try {
    // a 2k context is plenty for short chat and keeps memory (the KV cache) small
    engine = await webllm.CreateWebWorkerMLCEngine(worker, modelId, cfg, { context_window_size: 2048 });
  } catch (err) {
    console.warn("Retrying without the context cap", err);
    engine = await webllm.CreateWebWorkerMLCEngine(worker, modelId, cfg);
  }
  setFlag(null);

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
    // Structured output: the model is forced to follow a JSON schema (used by the character designer).
    async json(messages, schema) {
      const res = await engine.chat.completions.create({
        messages,
        stream: false,
        temperature: 0.6,
        max_tokens: 1600,
        response_format: { type: "json_object", schema: JSON.stringify(schema) },
      });
      return res.choices[0]?.message?.content ?? "";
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
    async json(messages, schema) {
      const last = messages[messages.length - 1].content.toLowerCase();
      const isFood = schema?.properties?.hunger !== undefined;
      const hit = presetFor(last, isFood ? "food" : "character") || (isFood ? FOODS.cookie : CHARACTERS.horse);
      return JSON.stringify(hit);
    },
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
