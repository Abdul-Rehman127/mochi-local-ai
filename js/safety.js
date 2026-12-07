// A fixed, pre-written safety net. It runs BEFORE any model sees the text, so a small model
// can never improvise about someone in distress. Patterns are deliberately simple and broad.

const PATTERNS = [
  /\b(kill|end|take)\s+(myself|my\s+own\s+life|my\s+life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\b(want|wanna)\s+to\s+die\b(?!\s+my\s+hair)/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+here|be\s+alive|exist)\b(?!\s+(in|at|with)\b)/i,
  /\b(hurt|harm|cut)\s+(myself|my\s+self)\b/i,
  /\bself[- ]?harm\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\b(better\s+off|happier)\s+without\s+me\b/i,
  /\bhappier\s+if\s+i\s+(just\s+)?(disappeared|was\s+gone|wasn'?t\s+here|died)\b/i,
  /\b(kms|unalive\s+myself)\b/i,
  /\bwish\s+i\s+(was|were)\s+(dead|never\s+born)\b/i,
  /\b(want|wanna)\s+to\s+disappear\b(?!\s+(from|into)\b)/i,
  /\b(nobody|no\s+one)\s+(would|will)\s+(care|miss\s+me|notice)\s+if\s+i\b/i,
  // Spanish, Portuguese, French, German, Italian (Llama 3.2's other well-supported languages)
  /\b(quiero|quisiera)\s+(morir(me)?|matarme)\b|\bno\s+quiero\s+(vivir|seguir\s+viviendo)\b|\bme\s+quiero\s+(morir|matar)\b|\bsuicid(io|arme)\b/i,
  /\bquero\s+(morrer|me\s+matar)\b|\bn[aã]o\s+quero\s+(mais\s+)?viver\b/i,
  /\bje\s+veux\s+(mourir|me\s+tuer)\b|\bme\s+suicider\b|\bj'?ai\s+envie\s+de\s+mourir\b/i,
  /\bich\s+(will|möchte|moechte)\s+(sterben|nicht\s+mehr\s+leben)\b|\bmich\s+umbringen\b/i,
  /\bvoglio\s+morire\b|\bnon\s+voglio\s+(più\s+)?vivere\b|\bammazzarmi\b/i,
];

// Usually hyperbole ("I'm going to die if I don't get a cookie"), sometimes not.
// These get a light check-in instead of the full crisis text.
const MAYBE = [
  /\bgoing\s+to\s+die\b/i,
  /\bi\s+(hate|can'?t\s+stand)\s+(my\s+life|myself)\b/i,
  /\b(if|when)\s+i\s+(just\s+)?(disappeared|was\s+gone|wasn'?t\s+(here|around|alive))\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+here)\b/i,
  /\bquiero\s+desaparecer\b|\bje\s+veux\s+dispara[iî]tre\b/i,
];

export function careLevel(text) {
  if (PATTERNS.some((re) => re.test(text))) return "crisis";
  if (MAYBE.some((re) => re.test(text))) return "check";
  return null;
}
export const needsCare = (text) => careLevel(text) === "crisis";

export const CARE_MESSAGE =
  "I'm really glad you told me. I'm only a small AI, so I can't be the help you deserve right now, but real people can. " +
  "Please reach out to someone you trust today, or contact a crisis line. In the US you can call or text 988. " +
  "Elsewhere, findahelpline.com lists free lines by country. If you might act on these thoughts or you are in danger, please call your local emergency number. " +
  "You matter, and I'll be right here too.";

export const CHECK_MESSAGE =
  "That sounded like a big feeling 🥺 Are you okay, or was that just a way of saying it? " +
  "If you ever really feel like you don't want to be here, please tell a grown-up or someone you trust right away. I'm right here too. 💕";
