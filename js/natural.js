// Mochi's natural voice: a small text-to-speech model that runs on your graphics chip.
// It only runs from the voice pack you downloaded (see packs.js), so it works offline and never fetches by surprise.
// If anything goes wrong, Mochi goes back to your device's built-in voice.
import { status, open } from "./packs.js";

let engine = null, lib = null, loading = null, voiceName = "Kiki";
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// The WebGPU engine is not reliable on iPhone and iPad yet (its pronunciation data cannot load there), so we do not offer it.
export const naturalSupported = () => typeof navigator !== "undefined" && "gpu" in navigator && !isIOS();

export const setNaturalVoice = (name) => { if (name) voiceName = name; };
export const naturalLoaded = () => !!engine;

export function unloadNatural() {
  try { engine?.device?.destroy?.(); } catch { /* ignore */ }
  engine = null; lib = null; loading = null;
}

export function loadNatural() {
  if (engine) return Promise.resolve(engine);
  loading ||= (async () => {
    const st = await status("voice");
    if (!st.installed) throw new Error("voice-pack-missing");
    const urls = await Promise.all(["engine.js", "model.onnx", "voices.npz"].map((f) => open("voice", f)));
    try {
      lib = await import(/* @vite-ignore */ urls[0]);
      const e = new lib.KittenTTSEngine();
      await e.init();
      await e.loadModel(urls[1], urls[2]);
      engine = e;
      return e;
    } finally { urls.forEach((u) => URL.revokeObjectURL(u)); }
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

// returns a WAV blob for one sentence
export async function synthesize(text, { speed = 1.05 } = {}) {
  const e = await loadNatural();
  let timer;
  const slow = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("natural-voice-slow")), 9000); });
  try {
    return await Promise.race([(async () => {
      const { ids } = await lib.textToInputIds(text);
      const { waveform } = await e.generate(ids, voiceName, speed, text.length);
      return lib.float32ToWav(waveform, 24000);
    })(), slow]);
  } finally { clearTimeout(timer); }
}
