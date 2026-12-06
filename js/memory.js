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
