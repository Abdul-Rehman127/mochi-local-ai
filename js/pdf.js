// Reading PDFs in the browser with pdf.js. Nothing is uploaded anywhere.

const BASE = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
let lib = null;

async function loadLib() {
  if (lib) return lib;
  lib = await import(BASE + "pdf.min.mjs");
  // The worker lives on a CDN, so fetch it and serve it from a same-origin blob.
  const res = await fetch(BASE + "pdf.worker.min.mjs");
  const blob = new Blob([await res.text()], { type: "text/javascript" });
  lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
  return lib;
}

export const MAX_BYTES = 25 * 1024 * 1024;

export async function extractText(file, { maxPages = 40 } = {}) {
  const pdfjs = await loadLib();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages = Math.min(doc.numPages, maxPages);
  const parts = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    parts.push(content.items.map((it) => it.str).join(" "));
  }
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
