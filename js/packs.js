// Downloadable packs: big optional files (like the voice) that you fetch once, keep on this device and can delete.
// Files live in Cache Storage under "pack-<id>-v<version>" (never touched by app updates), and a pack only counts
// as installed once every file is there and a marker was written last, so a half download never looks finished.

const HF = "https://huggingface.co/KittenML";
const LIB = "https://cdn.jsdelivr.net/npm/kitten-tts-webgpu@0.1.1/dist-lib/index.js";

export const PACKS = {
  voice: {
    id: "voice", version: 1, name: "Mochi's voice",
    note: "Runs on your graphics chip. Works offline after the download.",
    variants: {
      small:  { label: "Small", mb: 27, files: [
        { name: "engine.js", url: LIB, bytes: 3_025_000 },
        { name: "model.onnx", url: `${HF}/kitten-tts-nano-0.8-int8/resolve/main/kitten_tts_nano_v0_8.onnx`, bytes: 24_000_000 },
        { name: "voices.npz", url: `${HF}/kitten-tts-nano-0.8-int8/resolve/main/voices.npz`, bytes: 250_000 },
      ] },
      better: { label: "Better", mb: 45, files: [
        { name: "engine.js", url: LIB, bytes: 3_025_000 },
        { name: "model.onnx", url: `${HF}/kitten-tts-micro-0.8/resolve/main/kitten_tts_micro_v0_8.onnx`, bytes: 41_000_000 },
        { name: "voices.npz", url: `${HF}/kitten-tts-micro-0.8/resolve/main/voices.npz`, bytes: 250_000 },
      ] },
    },
  },
};

const cacheName = (id) => `pack-${id}-v${PACKS[id].version}`;
const MARK = "/__pack__/complete";
const keyOf = (id, file) => `/__pack__/${id}/${file}`;
const hasCaches = () => typeof caches !== "undefined";

export const packsSupported = () => hasCaches() && typeof Response !== "undefined";

// { installed, variant, bytes }
export async function status(id) {
  if (!hasCaches()) return { installed: false };
  try {
    if (!(await caches.has(cacheName(id)))) return { installed: false };
    const c = await caches.open(cacheName(id));
    const m = await c.match(MARK);
    if (!m) return { installed: false };
    const info = await m.json();
    const v = PACKS[id].variants[info.variant];
    if (!v) return { installed: false };
    for (const f of v.files) if (!(await c.match(keyOf(id, f.name)))) return { installed: false };
    return { installed: true, variant: info.variant, bytes: info.bytes };
  } catch { return { installed: false }; }
}

export async function spaceFor(bytes) {
  try {
    const e = await navigator.storage?.estimate?.();
    if (!e || !e.quota) return true;
    return e.quota - (e.usage || 0) > bytes * 1.3;
  } catch { return true; }
}

// downloads every file with real progress; onProgress({done, total, file})
export async function install(id, variant, { onProgress, signal } = {}) {
  const pack = PACKS[id], v = pack.variants[variant];
  if (!v) throw new Error("unknown pack variant");
  const total0 = v.files.reduce((n, f) => n + f.bytes, 0);
  if (!(await spaceFor(total0))) throw Object.assign(new Error("not enough space"), { code: "space" });
  try { await navigator.storage?.persist?.(); } catch { /* optional */ }
  await caches.delete(cacheName(id));
  const c = await caches.open(cacheName(id));
  let total = total0, done = 0;
  try {
    for (const f of v.files) {
      const res = await fetch(f.url, { signal, mode: "cors" });
      if (!res.ok) throw new Error(`download failed (${res.status})`);
      const len = Number(res.headers.get("content-length")) || 0;
      if (len) total += len - f.bytes;
      const parts = [];
      const reader = res.body?.getReader();
      if (reader) {
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          parts.push(value); done += value.length;
          onProgress?.({ done, total: Math.max(total, done), file: f.name });
        }
      } else { const b = await res.arrayBuffer(); parts.push(new Uint8Array(b)); done += b.byteLength; onProgress?.({ done, total: Math.max(total, done), file: f.name }); }
      const blob = new Blob(parts, { type: f.name.endsWith(".js") ? "text/javascript" : "application/octet-stream" });
      if (blob.size < 1000) throw new Error("file looks empty");
      await c.put(keyOf(id, f.name), new Response(blob, { headers: { "content-type": blob.type, "content-length": String(blob.size) } }));
    }
    await c.put(MARK, new Response(JSON.stringify({ variant, bytes: done, at: Date.now() }), { headers: { "content-type": "application/json" } }));
  } catch (e) {
    await caches.delete(cacheName(id)).catch(() => {});
    throw e;
  }
  return { variant, bytes: done };
}

export async function remove(id) {
  if (!hasCaches()) return;
  await caches.delete(cacheName(id)).catch(() => {});
}

// an object URL for one cached file (caller revokes it when done)
export async function open(id, file) {
  const c = await caches.open(cacheName(id));
  const r = await c.match(keyOf(id, file));
  if (!r) throw new Error("pack file missing: " + file);
  return URL.createObjectURL(await r.blob());
}

export const fmtMB = (b) => (b / 1_000_000 >= 10 ? Math.round(b / 1_000_000) : (b / 1_000_000).toFixed(1)) + " MB";
