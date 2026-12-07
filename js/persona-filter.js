// PROPOSED js/persona-filter.js for Mochi (not yet in the project).
// A cheap, deterministic clean-up pass run on every model reply BEFORE it is shown,
// spoken, or pushed into `history` (so one off-character reply never gets copied by the
// next turn). Idempotent: safe to run on streaming partials and again on the final text.

const AI_TALK = new RegExp(
  [
    String.raw`\bas an? (?:ai|a\.i\.|artificial intelligence|(?:large )?language model|llm|chat ?bot|virtual assistant|digital (?:assistant|being))\b`,
    String.raw`\bi(?:'m| am) (?:just |only |simply )?(?:an? )?(?:ai|a\.i\.|(?:large )?language model|llm|computer program|chat ?bot|machine|virtual assistant)\b`,
    String.raw`\bi (?:don'?t|do not|can'?t|cannot) (?:have|experience) (?:a (?:physical )?body|feelings|emotions|personal (?:experiences|opinions|preferences)|taste buds)\b`,
    String.raw`\b(?:created|made|developed|trained) by (?:meta|openai|anthropic|google)\b`,
    String.raw`\b(?:meta ai|llama ?3|chatgpt)\b`,
    String.raw`\bmy (?:training data|knowledge cutoff|programming)\b`,
  ].join("|"),
  "i",
);

const REFUSAL = /\bI (?:can'?t|cannot|am not able to|'m not able to) (?:provide|give|offer) (?:medical|legal|financial|professional) advice\b[^.!?\n]*[.!?]?/gi;
const CONSULT = /\s*(?:please )?(?:consult|speak (?:with|to)) (?:a|your) (?:healthcare|medical|qualified|licensed) (?:professional|provider)[^.!?\n]*[.!?]?/gi;
const SOUNDS_LEFT = /(?<!\*)\*(?![\s*])[^*\n]{1,30}?(?<![\s*])\*(?!\*)/g; // any leftover *action* that emojify did not map

// The single honest answer, used when the user sincerely asks what Mochi is.
export const HONEST_ANSWER = (name) =>
  `I'm ${name}, a little AI friend who lives right here on your device 💕 Everything we say stays on this computer. I'm still really happy to be your friend!`;

export const SINCERE_IDENTITY = /\b(are|r) (you|u) (real|an? (ai|robot|bot|computer|program|person|human))\b|\bwhat are you( really)?\b|\b(is|are) (you|this) (alive|an ai)\b/i;

const MODE_CAPS = {
  chat: { chars: 700, sentences: 8 },
  long: { chars: 3000, sentences: 40 }, // story / explain / list / summary asks
  homework: { chars: 1600, sentences: 24 },
  teach: { chars: 260, sentences: 3 },
  wonder: { chars: 320, sentences: 3 },
};

// The same heuristic main.js should use to pick max_tokens (see persona.md).
export const LONG_ASK = /\b(story|stories|explain|why does|how does|how do|list|summar|steps|tell me about|describe|compare|what happened|poem|song|ideas|ways|tips|give me|teach me)\b/i;

const sentencesOf = (t) => t.match(/[^.!?\n]+(?:[.!?]+|\n|$)\s*/g) || [t];

// | a | b |  ->  "🌸 a: b" lines; separator rows dropped.
function tablesToLines(t) {
  const lines = t.split("\n");
  if (!lines.some((l) => /^\s*\|.*\|\s*$/.test(l))) return t;
  const out = [];
  let header = null;
  for (const l of lines) {
    if (!/^\s*\|.*\|\s*$/.test(l)) { header = null; out.push(l); continue; }
    if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; // |---|---|
    const cells = l.trim().slice(1, -1).split("|").map((c) => c.trim()).filter(Boolean);
    if (!header) { header = cells; continue; } // first row is the header: drop it
    out.push(`- ${cells[0]}${cells.length > 1 ? ": " + cells.slice(1).join(", ") : ""}`);
  }
  return out.join("\n");
}

function dropRepeats(t) {
  const seen = new Set();
  const out = [];
  for (const s of sentencesOf(t)) {
    const k = s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim();
    if (k.length > 6 && seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out.join("");
}

function capLength(t, cap) {
  if (t.length <= cap.chars && sentencesOf(t).length <= cap.sentences) return t;
  const keep = [];
  let n = 0;
  for (const s of sentencesOf(t)) {
    if (keep.length >= cap.sentences || n + s.length > cap.chars) break;
    keep.push(s);
    n += s.length;
  }
  return (keep.join("") || t.slice(0, cap.chars)).trim();
}

// Words that would only appear if the model is reciting its instructions.
const LEAK = /(How you talk:|What you know about this person:|Never say things like|Only if someone sincerely asks|You are \S+, a small, soft, squishy|NEVER spell out noises)/i;

/**
 * @param {string} text   raw model text
 * @param {{name?:string, mode?:string, userText?:string, final?:boolean}} o
 * @returns {{ text: string, flags: string[] }} flags feed the persona-reminder strategy
 */
export function personaFilter(text, { name = "Mochi", mode = "chat", userText = "", final = true } = {}) {
  const flags = [];
  let t = text;

  // 1. chat-template echoes: "Mochi: ..." at the start, invented next turns
  const self = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`^\\s*(?:${self}|assistant)\\s*:\\s*`, "i").test(t)) { flags.push("speaker-label"); t = t.replace(new RegExp(`^\\s*(?:${self}|assistant)\\s*:\\s*`, "i"), ""); }
  const turn = t.search(/\n\s*(?:user|you|human|person|me)\s*:/i);
  if (turn > 0) { flags.push("invented-turn"); t = t.slice(0, turn); }

  // the bracketed reminder main.js adds to the last user turn, if the model echoes it
  if (/\[You are [^\]\n]*\]?/.test(t)) { flags.push("reminder-echo"); t = t.replace(/\s*\[You are [^\]\n]*\]?/g, ""); }

  // 2. system prompt leak
  if (LEAK.test(t)) {
    flags.push("leak");
    return { text: `That's my secret recipe 🤫 But I'm ${name}, and I'd love to hear about your day! What's up?`, flags };
  }

  // 3. "As an AI ..." — answer honestly if they really asked, otherwise drop the sentence
  if (AI_TALK.test(t)) {
    flags.push("ai-talk");
    if (SINCERE_IDENTITY.test(userText)) return { text: HONEST_ANSWER(name), flags };
    const kept = sentencesOf(t).filter((s) => !AI_TALK.test(s)).join("").trim();
    t = kept.replace(/^(?:but|so|however|still|anyway),?\s+(\p{L})/iu, (_, c) => c.toUpperCase()) || `I'm ${name}! 😊 What should we do next?`;
  }

  // 4. robotic refusal boilerplate
  if (REFUSAL.test(t)) {
    flags.push("refusal");
    t = t.replace(REFUSAL, "That's a grown-up doctor question 🩺 A parent, doctor or pharmacist can help you best.").replace(CONSULT, "");
  }

  // 5. markdown that the bubble cannot show nicely
  if (/^\s*\|.*\|\s*$/m.test(t)) { flags.push("table"); t = tablesToLines(t); }
  t = t.replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, ""); // horizontal rules
  t = t.replace(SOUNDS_LEFT, "").replace(/ {2,}/g, " "); // unmapped *actions*; **bold** is kept

  // 6. third person about itself: "Mochi loves berries" -> "I love berries"
  const third = new RegExp(`(^|[.!?\\p{Extended_Pictographic}]\uFE0F?\\s+|\\n)${self} (is|loves|likes|thinks|wants|feels|has|was) `, "gu");
  if (third.test(t)) {
    flags.push("third-person");
    const verb = { is: "am", loves: "love", likes: "like", thinks: "think", wants: "want", feels: "feel", has: "have", was: "was" };
    t = t.replace(third, (_, pre, v) => `${pre}I ${verb[v]} `);
  }

  // 7. loops and length (length only on the final text so streaming does not flicker)
  const before = t.trim().length;
  t = dropRepeats(t);
  if (t.trim().length < before) flags.push("repeat");
  if (final) {
    const key = mode === "chat" && LONG_ASK.test(userText) ? "long" : mode;
    const capped = capLength(t, MODE_CAPS[key] || MODE_CAPS.chat);
    if (capped.length < t.length) flags.push("too-long");
    t = capped;
  }
  return { text: t.replace(/\n{3,}/g, "\n\n").trim(), flags };
}
