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
      // if the graphics device is lost (tab was hidden, driver reset), forget the engine so the next line reloads it
      try { e.device?.lost?.then(() => { if (engine === e) { engine = null; loading = null; } }); } catch { /* ignore */ }
      // warm-up: the first run compiles the graphics programs, which is slow. Do it now, not in the middle of a sentence.
      try {
        const { ids } = await lib.textToInputIds("Hi there.");
        await e.generate(ids, voiceName, 1, 9);
      } catch (err) { console.warn("[mochi] voice warm-up skipped", err); }
      engine = e;
      return e;
    } finally { urls.forEach((u) => URL.revokeObjectURL(u)); }
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

// The voice engine can only do one thing at a time: running two lines at once is what used to break it.
// So every request waits its turn in this line.
let chain = Promise.resolve();

async function run(text, speed) {
  const e = await loadNatural();
  let timer;
  const slow = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("natural-voice-slow")), 25000 + text.length * 200); });
  try {
    return await Promise.race([(async () => {
      const { ids } = await lib.textToInputIds(text);
      const { waveform } = await e.generate(ids, voiceName, speed, text.length);
      return lib.float32ToWav(waveform, 24000);
    })(), slow]);
  } finally { clearTimeout(timer); }
}

// returns a WAV blob for one sentence. One failure never ends it: it reloads the engine and tries once more.
export function synthesize(text, { speed = 1.05, skip } = {}) {
  const job = chain.then(async () => {
    if (skip?.()) throw new Error("skipped");
    try { return await run(text, speed); }
    catch (err) {
      if (String(err?.message).includes("missing")) throw err;
      console.warn("[mochi] voice hiccup, reloading it and trying once more", err);
      unloadNatural();
      return await run(text, speed);
    }
  });
  chain = job.catch(() => {});
  return job;
}
