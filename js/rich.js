// Safe little markdown for Mochi's replies: **bold**, *italic*, `code`, # headings.
// Built from DOM nodes (never innerHTML), so nothing a model writes can inject markup.

const INLINE = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+?`|\*(?![\s*])[^*\n]+?(?<![\s*])\*)/g;

function inline(text, into) {
  const parts = text.split(INLINE);
  for (const part of parts) {
    if (!part) continue;
    let node;
    if (/^\*\*[^*]+\*\*$|^__[^_]+__$/.test(part)) { node = document.createElement("strong"); node.textContent = part.slice(2, -2); }
    else if (/^`[^`]+`$/.test(part)) { node = document.createElement("code"); node.textContent = part.slice(1, -1); }
    else if (/^\*[^*]+\*$/.test(part)) { node = document.createElement("em"); node.textContent = part.slice(1, -1); }
    else node = document.createTextNode(part.replace(/\*\*/g, "")); // a half-written ** while text is still arriving
    into.appendChild(node);
  }
}

export function richFragment(text) {
  const frag = document.createDocumentFragment();
  text.split("\n").forEach((line, i) => {
    if (i) frag.appendChild(document.createElement("br"));
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      const s = document.createElement("strong");
      inline(h[1], s);
      frag.appendChild(s);
    } else inline(line, frag);
  });
  return frag;
}

// plain text version, for reading aloud
export const plain = (text) => text.replace(/\*\*|__|`|^#{1,4}\s+/gm, "").replace(/(^|\s)\*(?=\S)|(?<=\S)\*(?=\s|$)/g, "$1");
