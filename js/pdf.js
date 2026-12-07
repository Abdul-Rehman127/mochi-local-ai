// Reading PDFs in the browser with pdf.js. Nothing is uploaded anywhere.

const BASE = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
let lib = null;

const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

async function loadLib() {
  if (lib) return lib;
  const m = await withTimeout(import(BASE + "pdf.min.mjs"), 25000, "pdf-lib-timeout");
  // The worker lives on a CDN, so fetch it and serve it from a same-origin blob.
  const res = await withTimeout(fetch(BASE + "pdf.worker.min.mjs"), 25000, "pdf-worker-timeout");
  const blob = new Blob([await res.text()], { type: "text/javascript" });
  m.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
  lib = m;
  return lib;
}

export const MAX_BYTES = 25 * 1024 * 1024;

export async function extractText(file, { maxPages = 40, onPage } = {}) {
  const pdfjs = await loadLib();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages = Math.min(doc.numPages, maxPages);
  const parts = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    parts.push(content.items.map((it) => it.str).join(" "));
    onPage?.(i, pages);
    if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0)); // let the page breathe
  }
  doc.destroy?.();
  return { text: parts.join("\n\n").replace(/[ \t]+/g, " ").trim(), pages: doc.numPages, read: pages };
}

// Small models have short memories, so cut long text into bite-sized pieces.
export function chunkText(text, size = 1800) {
  const chunks = [];
  let rest = text;
  while (rest.length > size) {
    let cut = rest.lastIndexOf(". ", size);
    if (cut < size * 0.5) cut = size;
    chunks.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1);
  }
  if (rest.trim()) chunks.push(rest.trim());
  return chunks;
}

const STOP = new Set("the a an and or of to in on for with is are was were be it this that what who how why when do does did you your me my i about from as at by can tell say file pdf please".split(" "));
const words = (t) => (t.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !STOP.has(w));

// The first sentence or two of a chunk: a free, instant "note" with no model call.
export function lead(chunk, max = 220) {
  const s = chunk.match(/[^.!?]+[.!?]+/g);
  const first = (s ? s[0] : chunk).replace(/\s+/g, " ").trim();
  return first.length > max ? first.slice(0, max).replace(/\s+\S*$/, "") + "..." : first;
}

// Find the pieces of the document that best match a question (plain word matching, no model).
export function pickChunks(chunks, query, k = 2, maxChars = 1400) {
  const q = new Set(words(query));
  if (!q.size) return "";
  const scored = chunks.map((c, i) => {
    const ws = words(c);
    let hit = 0;
    for (const w of ws) if (q.has(w)) hit++;
    return { i, c, score: hit / Math.sqrt(ws.length || 1) };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
  return scored.sort((a, b) => a.i - b.i).map((x) => x.c.slice(0, Math.floor(maxChars / k))).join("\n...\n");
}
