// Mochi shows feelings with emoji instead of spelled-out noises like "eek" or "wheee".

const RULES = [
  [/\b(?:ee+k|yee+k|yikes|eep)\b[!.]*/gi, "😱"],
  [/\b(?:ew+w*|eww+|yuck|blegh)\b[!.]*/gi, "🤢"],
  [/\b(?:w?h?e{3,}|woo+hoo+)\b!*/gi, "🎉"],
  [/\b(?:ye+ay+|yay+|hooray|hurray)\b!*/gi, "🎉"],
  [/\b(?:he){2,}h?\b|\bhah?a(?:ha)*\b|\bteehee\b/gi, "😄"],
  [/\b(?:aw+w*|awww+)\b!*/gi, "🥹"],
  [/\b(?:squee+|uwu|owo)\b!*/gi, "🥰"],
  [/\b(?:nom(?:\s+nom)*)\b!*/gi, "😋"],
  [/\bm{3,}h?\b|\bmm+h?m+\b|\bmmm+\b/gi, "😋"],
  [/\b(?:oo+h+|ooo+)\b!*/gi, "😮"],
  [/\b(?:hm+|hmm+)\b[.!]*/gi, "🤔"],
  [/\b(?:boop|bonk)\b!*/gi, "👉"],
  [/\b(?:zzz+)\b/gi, "😴"],
];
const ACTIONS = { yawn: "🥱", giggles: "😆", giggle: "😆", sigh: "😮‍💨", smiles: "😊", waves: "👋", hums: "🎵", "tiny hum": "🎵", blush: "😊", blushes: "😊", hugs: "🤗", sniffs: "👃", nods: "🙂" };

export function emojify(text) {
  let t = text;
  t = t.replace(/\*(?! )([^*\n]{1,24}?)(?<! )\*/g, (m, a) => ACTIONS[a.trim().toLowerCase()] ?? m);
  for (const [re, e] of RULES) t = t.replace(re, e);
  // tidy leftovers
  t = t.replace(/(\p{Extended_Pictographic}️?)[,.]+(?=\s|$)/gu, "$1").replace(/(\p{Extended_Pictographic}️?)(\s*\1)+/gu, "$1").replace(/ {2,}/g, " ").replace(/\s+([,.!?])/g, "$1");
  return t;
}

export const firstEmoji = (text) => (text.match(/\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/u) || [null])[0];

// for the computer voice: drop emoji so they are not read out loud
export const stripEmoji = (text) => text.replace(/\p{Extended_Pictographic}[️‍]*/gu, "").replace(/[⃣️]/g, "");

const BULLETS = ["🌸", "⭐", "🍓", "💡", "🌈", "🍀", "🎈", "🧁"];
export const bulletFor = (i) => BULLETS[i % BULLETS.length];
const KEYCAPS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣"];
export const keycap = (i) => KEYCAPS[i] || String(i + 1);
