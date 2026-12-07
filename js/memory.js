// Mochi's memory of you. Stored only in this browser (localStorage), never sent anywhere.

const KEY = "mochi.memory.v1";

const EMPTY = { name: "", likes: "", style: "", notes: [] };

export function loadMemory() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY, notes: [] };
    return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    return { ...EMPTY, notes: [] };
  }
}

export function saveMemory(mem) {
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
  } catch {
    // storage can be blocked (private windows); Mochi just forgets next time
  }
}

export function forgetEverything() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

// The getting-to-know-you questions Mochi asks on first visit.
export const ONBOARDING = [
  { key: "name", ask: "Hi! I'm Mochi. What should I call you?" },
  { key: "likes", ask: "Nice to meet you, {name}! What are some things you like? Anything at all." },
  {
    key: "style",
    ask: "Last one. When I explain things, what's best for you?",
    options: ["Short and simple", "Step by step", "With fun examples"],
  },
];

export function profileText(mem) {
  const lines = [];
  if (mem.name) lines.push(`The person's name is ${mem.name}.`);
  if (mem.likes) lines.push(`Things they like: ${mem.likes}.`);
  if (mem.style) lines.push(`They prefer explanations that are: ${mem.style}.`);
  for (const n of mem.notes.slice(-10)) lines.push(n);
  return lines.join("\n");
}

// "oh hi, my name is abdul!" -> "Abdul". Pulls the name out of a sentence instead of keeping the whole thing.
const FILLER = new Set(["hi", "hello", "hey", "heya", "hiya", "yo", "oh", "me", "well", "um", "uh", "so", "ok", "okay", "sure", "yes", "yeah", "yep", "hmm", "and", "please", "there", "mochi", "bun", "mimi", "boo"]);
const NOT_NAME = new Set(["a", "an", "the", "just", "really", "very", "so", "not", "fine", "good", "great", "happy", "sad", "tired", "ok", "okay", "here", "back", "new", "your", "friend", "student", "kid", "boy", "girl", "human", "person"]);
export function cleanName(raw) {
  let t = String(raw || "").replace(/[\u{1F000}-\u{1FFFF}☀-➿️]/gu, " ").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const take = (s) => {
    const words = s.replace(/[^\p{L}\p{M}'’\- ]/gu, " ").split(/\s+/).filter(Boolean);
    const out = [];
    for (const w of words) {
      const lw = w.toLowerCase();
      if (!out.length && (FILLER.has(lw) || NOT_NAME.has(lw))) continue;
      if (NOT_NAME.has(lw) || /^(and|but|i|you|is|am|are|my|me|call|please|thanks|thank|nice|to|meet)$/i.test(lw)) break;
      out.push(w);
      if (out.length >= 3) break;
    }
    return out.join(" ");
  };
  const pats = [
    /\b(?:my name(?:'s| is| was)?|name(?:'s| is)|my name's)\s+(?:is\s+)?(.+)$/i,
    /\b(?:you can |u can |just |please |they |everyone |people |everybody )*call(?:s)? me\s+(.+)$/i,
    /\b(?:i am|i'm|im|i’m|this is|it's|its|it is|i go by|they call me|the name is)\s+(.+)$/i,
    /\b(?:me|it)\s+(?:is|=)\s+(.+)$/i,
  ];
  for (const re of pats) {
    const m = t.match(re);
    if (m) { const n = take(m[1]); return n ? titleCase(n) : ""; }
  }
  // no sentence: "hi abdul", "abdul here", or just "abdul"
  const n = take(t.replace(/\b(here|speaking|again)\b.*$/i, ""));
  return n ? titleCase(n) : "";
}
const titleCase = (s) => s.split(" ").map((w) => (w === w.toLowerCase() || w === w.toUpperCase() ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w)).join(" ").slice(0, 24);
