// A fixed, pre-written safety net. It runs BEFORE any model sees the text, so a small model
// can never improvise about someone in distress. Patterns are deliberately simple and broad.

const PATTERNS = [
  /\b(kill|end|take)\s+(myself|my\s+own\s+life|my\s+life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+here|be\s+alive)\b/i,
  /\b(hurt|harm|cut)\s+(myself|my\s+self)\b/i,
  /\bself[- ]?harm\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+without\s+me\b/i,
];

export function needsCare(text) {
  return PATTERNS.some((re) => re.test(text));
}

export const CARE_MESSAGE =
  "I'm really glad you told me. I'm only a small AI, so I can't be the help you deserve right now, but real people can. " +
  "Please reach out to someone you trust today, or contact a crisis line. In the US you can call or text 988. " +
  "Elsewhere, findahelpline.com lists free lines by country. If you might act on these thoughts or you are in danger, please call your local emergency number. " +
  "You matter, and I'll be right here too.";
