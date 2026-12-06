// Little games, the daily wonder question and the mood diary. All local, no model needed.

// ---------- riddles ----------
export const RIDDLES = [
  { q: "I have hands but I cannot clap. What am I?", a: ["clock", "watch"], hint: "You look at me to know the time." },
  { q: "What has to be broken before you can use it?", a: ["egg"], hint: "Breakfast!" },
  { q: "The more you take, the more you leave behind. What am I?", a: ["footstep", "footsteps", "step", "steps"], hint: "Think of walking." },
  { q: "What gets wetter the more it dries?", a: ["towel"], hint: "You use it after a shower." },
  { q: "I have keys but open no locks. What am I?", a: ["piano", "keyboard"], hint: "Music or typing." },
  { q: "What can you catch but not throw?", a: ["cold", "a cold"], hint: "Achoo!" },
  { q: "What has a face and two hands but no arms or legs?", a: ["clock", "watch"], hint: "Tick tock." },
  { q: "What goes up but never comes down?", a: ["age", "your age"], hint: "Birthdays." },
  { q: "I'm tall when I'm young and short when I'm old. What am I?", a: ["candle"], hint: "Make a wish." },
  { q: "What has many teeth but cannot bite?", a: ["comb"], hint: "Used on hair." },
  { q: "What runs but never walks and has a mouth but never talks?", a: ["river"], hint: "Water!" },
  { q: "What building has the most stories?", a: ["library"], hint: "Books." },
];

// ---------- rock paper scissors ----------
export const RPS = ["Rock", "Paper", "Scissors"];
export function rpsResult(me, mochi) {
  if (me === mochi) return "tie";
  const wins = { Rock: "Scissors", Paper: "Rock", Scissors: "Paper" };
  return wins[me] === mochi ? "win" : "lose";
}

// ---------- guess the word ----------
export const WORDS = [
  "apple", "bread", "cloud", "dance", "eagle", "flute", "grape", "heart", "juice", "koala",
  "lemon", "mouse", "night", "ocean", "piano", "queen", "river", "smile", "tiger", "umbra",
  "voice", "water", "zebra", "candy", "daisy", "fairy", "happy", "image", "jelly", "light",
  "magic", "novel", "olive", "pearl", "quiet", "robot", "sugar", "train", "unity", "whale",
].filter((w) => w !== "umbra");

// feedback per letter: "o" right spot, "~" in the word but elsewhere, "." not in the word
export function scoreGuess(guess, answer) {
  const res = Array(5).fill(".");
  const left = answer.split("");
  for (let i = 0; i < 5; i++) if (guess[i] === answer[i]) { res[i] = "o"; left[i] = null; }
  for (let i = 0; i < 5; i++) {
    if (res[i] === "o") continue;
    const k = left.indexOf(guess[i]);
    if (k >= 0) { res[i] = "~"; left[k] = null; }
  }
  return res;
}

// ---------- daily wonder ----------
export const WONDERS = [
  "If you could talk to one kind of animal, which would you pick and what would you ask?",
  "What is the best smell in the world?",
  "If you could add one color to the rainbow, what would it be called?",
  "What is something small that makes your day better?",
  "If clouds had flavors, what would they taste like?",
  "What would you invent to make mornings easier?",
  "What is a skill you would love to learn, just for fun?",
  "If you had a secret room in your house, what would be inside?",
  "What is the kindest thing someone did for you recently?",
  "Why do you think we dream?",
  "If you could visit any place for one day, where would it be?",
  "What is your favorite sound?",
  "What would a perfectly lazy day look like for you?",
  "If your favorite food was a person, what would it be like?",
  "What is something you changed your mind about?",
  "What would you name a new star?",
  "What is a tiny adventure you could have this week?",
  "If you could have any superpower for one hour, what would you do with it?",
  "What makes a place feel cozy?",
  "What is one thing you are proud of, big or small?",
  "If books could talk, which one would be the funniest?",
  "What is the best gift you can give without spending money?",
  "What would you put in a time capsule for a year from now?",
  "How do you think the moon feels about being looked at every night?",
  "What is a song that always puts you in a good mood?",
  "If you could invent a holiday, what would we celebrate?",
  "What is something you would like to understand better?",
  "What is your favorite thing about rainy days?",
  "If you could shrink for a day, what would you explore?",
  "What is a question you wish someone would ask you?",
];

export function todaysWonder(date = new Date()) {
  const day = Math.floor(date.getTime() / 86_400_000 - date.getTimezoneOffset() / 1440);
  return WONDERS[((day % WONDERS.length) + WONDERS.length) % WONDERS.length];
}

// ---------- mood diary ----------
const DIARY = "mochi.diary.v1";
export const FEELINGS = ["Great", "Okay", "Meh", "Sad", "Stressed"];

export function loadDiary() {
  try { return JSON.parse(localStorage.getItem(DIARY)) || {}; } catch { return {}; }
}
export function saveFeeling(feeling, date = new Date()) {
  const d = loadDiary();
  d[date.toISOString().slice(0, 10)] = feeling;
  try { localStorage.setItem(DIARY, JSON.stringify(d)); } catch { /* storage blocked */ }
  return d;
}
export function recentDays(n = 7, date = new Date()) {
  const d = loadDiary();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(date.getTime() - i * 86_400_000);
    const key = t.toISOString().slice(0, 10);
    out.push({ key, label: t.toLocaleDateString(undefined, { weekday: "short" }), feeling: d[key] || null });
  }
  return out;
}
export function lowStreak(n = 3, date = new Date()) {
  const days = recentDays(n, date);
  return days.every((x) => x.feeling === "Sad" || x.feeling === "Stressed");
}

// ---------- daily flags (so a reward is only given once a day) ----------
const DAILY = "mochi.daily.v1";
export function dailyDone(key, date = new Date()) {
  try { return JSON.parse(localStorage.getItem(DAILY))?.[key] === date.toISOString().slice(0, 10); } catch { return false; }
}
export function markDaily(key, date = new Date()) {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(DAILY)) || {}; } catch { /* ignore */ }
  o[key] = date.toISOString().slice(0, 10);
  try { localStorage.setItem(DAILY, JSON.stringify(o)); } catch { /* ignore */ }
}
