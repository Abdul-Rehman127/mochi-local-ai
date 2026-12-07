import { createCreature } from "./creature.js";
import { PETS, PET_ORDER, getPet } from "./pets.js";
import { SCENES } from "./scenes.js";
import { PET_ART } from "./petart.js";
import { createCreature3D } from "./creature3d.js";
import { sound } from "./sound.js";
import { voice } from "./voice.js";
import { createBabbler } from "./babble.js";
import { loadMemory, saveMemory, ONBOARDING, forgetEverything, cleanName } from "./memory.js";
import { loadPet, savePet, checkIn, tick, feed as feedPet, addStars, isHungry, moodWord, buy, equip, ITEMS } from "./pet.js";
import { extractText, chunkText, lead, pickChunks, MAX_BYTES } from "./pdf.js";
import { createVoiceChat } from "./vchat.js";
import { buildSystemPrompt, spokenize, fewShot, fitContext, reminderFor, samplingFor, STOP, createLLMBrain, createDemoBrain, hasWebGPU, isIOS, tinyModel, MODELS } from "./brain.js";
import { personaFilter } from "./persona-filter.js";
import { careLevel, CARE_MESSAGE, CHECK_MESSAGE } from "./safety.js";
import { RIDDLES, RPS, rpsResult, WORDS, scoreGuess, todaysWonder, FEELINGS, saveFeeling, recentDays, lowStreak, dailyDone, markDaily } from "./games.js";
import { SNACKS } from "./snacks.js";
import { initDragFeed } from "./dragfeed.js";
import { emojify, firstEmoji, bulletFor, keycap } from "./emoji.js";
import { visemeFor } from "./lipsync.js";
import { updateRoom, isBedtime } from "./room.js";
import { richFragment } from "./rich.js";
import { loadNatural, naturalSupported, setNaturalVoice, unloadNatural } from "./natural.js";
import { PACKS, status as packStatus, install as packInstall, remove as packRemove, fmtMB, packsSupported } from "./packs.js";
import { setupTiles, chosenModel, showLoading, progress, stopLoading, showError } from "./wake.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.has("demo");

const log = $("log");
const input = $("input");
const send = $("send");
const chips = $("chips");
const loader = $("loader");
const stage = $("stage");

const THINK_MS = 600; // every reply, scripted or from the model, shows the thinking bubble for at least this long
const MIN_THINK_MS = THINK_MS; // Mochi always "thinks" for a moment so replies never feel instant or robotic

// ---------- options (kept in this browser only) ----------
const opts = { babble: true, read: true, sound: true, calm: false, pixel: false, large: false, natural: false, room: "full", volume: 80, voiceName: "", pitch: 135 };
let hadCalm = false;
try { const saved = JSON.parse(localStorage.getItem("mochi.opts") || "{}"); hadCalm = "calm" in saved; Object.assign(opts, saved); } catch { /* ignore */ }
// lighter devices start in calm mode (gentler animation); strong ones get the full show. You can change it any time.
const weakDevice = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
if (!hadCalm) opts.calm = matchMedia("(prefers-reduced-motion: reduce)").matches || weakDevice;
// new defaults (read aloud on, captions off in Talk mode, calm on weak devices): applied once to everyone, then your choices stick
try {
  if (localStorage.getItem("mochi.defaults") !== "3") {
    opts.read = true;
    opts.calm = matchMedia("(prefers-reduced-motion: reduce)").matches || weakDevice;
    localStorage.setItem("mochi.vc.caps", "0");
    localStorage.setItem("mochi.opts", JSON.stringify(opts));
    localStorage.setItem("mochi.defaults", "3");
  }
} catch { /* ignore */ }
const announce = (t) => { const s = document.getElementById("sr-status"); if (!s) return; s.textContent = ""; if (t) setTimeout(() => { s.textContent = t; }, 60); };
const saveOpts = () => { try { localStorage.setItem("mochi.opts", JSON.stringify(opts)); } catch { /* ignore */ } };

// ---------- Mochi herself ----------
const POKES = ["😄", "💕", "🥰", "😆", "✨", "👋", "😊", "🫶"];
let pokeCount = 0;
const PLAY_SOUND = { eye: "eek", nose: "boop", sneeze: "boing", tickle: "giggle", giggle: "giggle", pat: "purr", purr: "purr", stretch: "pop", boing: "boing", wave: "wave", hug: "purr", dance: "wave", beat: "beat", peekaboo: "pop", "peekaboo-end": "giggle", bubbles: "pop", pop: "pop", trick: "boing", squish: "boop", ear: "boop", tail: "boing", feet: "boop", highfive: "wave", thoughtpop: "pop", mouth: "boop", tryall: "wave" };
const PLAY_THOUGHT = { eye: "😵", nose: "🐽", sneeze: "🤧", tickle: "🤭", pat: "🥰", stretch: "🫠", wave: "👋", hug: "🤗", dance: "🎶", peekaboo: "🙈", "peekaboo-end": "😆", bubbles: "🫧", squish: "☺️", ear: "👂", tail: "〰️", feet: "🦶", highfive: "🙌", mouth: "👄", tryall: "🌟" };
let playStars = 0, beatN = 0;
const poke = {
  onPlay: (kind) => {
    if (kind === "beat") { sound.beat?.(beatN++); return; }
    const f = PLAY_SOUND[kind]; if (f && sound[f]) sound[f]();
    const em = PLAY_THOUGHT[kind];
    if (em && !sending) showThought(em, { ms: 1400 });
    if (kind === "tryall") { const k = "mochi.tryall." + pet.species; if (!pet[k]) { pet[k] = 1; addStars(pet, 3); renderStatus(); announce("You found everything I like! 3 stars!"); } return; }
    if (["tickle", "pat", "hug", "dance", "peekaboo-end", "trick"].includes(kind)) {
      const day = new Date().toDateString();
      if (pet.playDay !== day) { pet.playDay = day; pet.playStars = 0; }
      if ((pet.playStars || 0) < 5) { pet.playStars = (pet.playStars || 0) + 1; addStars(pet, 1); renderStatus(); }
    }
  },
  onPoke: () => {
    sound.poke();
    if (++pokeCount % 2 === 1 && !sending) showThought(POKES[Math.floor(Math.random() * POKES.length)], { ms: 1300 });
  },
};
const creature = (!params.has("flat") && createCreature3D($("creature"), poke)) || createCreature($("creature"), poke);
if (params.has("debug")) { window.__mochi = creature; window.__app = { get brain() { return brain; }, set brain(b) { brain = b; } }; }
creature.setPaused(true); // nothing to draw behind the wake-up screen

let voiceMode = false; // hands-free voice chat: listen, answer out loud, listen again
const speakAloud = () => (opts.read || voiceMode) && voice.supportsSpeech;
let beginListen = () => {};
let isListening = () => false;
let relistenTimer = null;
function relistenSoon() {
  clearInterval(relistenTimer);
  if (!voiceMode) return;
  relistenTimer = setInterval(() => {
    if (!voiceMode) { clearInterval(relistenTimer); return; }
    if (sending || voice.isBusy() || isListening()) return;
    clearInterval(relistenTimer);
    setTimeout(() => { if (voiceMode && !sending && !voice.isBusy()) beginListen(); }, 450); // a beat after she finishes talking
  }, 250);
}
voice.setMouth({ setViseme: (v) => creature.setViseme(v), setTalking: (v) => creature.setTalking(v) });
function stopSpeech() { voice.stop(); }
const babbler = createBabbler({
  onActive: (v) => voice.lips.hold("babble", v),
  onLetter: (ch) => creature.setViseme(ch === " " ? "closed" : visemeFor(ch)),
});
const speakerCbs = () => ({}); // the mouth is driven inside voice.js now

let memory = loadMemory();
const pet = loadPet();
let brain = null;
let failStreak = 0, retryText = "", sendingSince = 0;
let history = []; // { role: "user" | "assistant", content }
let sending = false;
let turnSeq = 0;
let queuedText = null; // something sent while she was still answering: never dropped, answered next
const safe = (f) => { try { return f(); } catch (e) { console.warn(e); } };
let doc = null; // { name, summary, notes, chunks, pieces } once a PDF has been fed
let mode = "chat"; // chat | homework | teach | wonder
let gentleTurns = 0; // after a care message or a sad message, stay soft for a few replies
let homeworkTurns = 0; // homework mode lasts for the follow-ups too, not just one reply
let lastFlags = []; // what persona-filter had to fix last time (drives the reminder)
const SAD = /\b(sad|cry|crying|died|dead|lonely|scared|afraid|bullied|bully|hurts?|hate myself|miss (him|her|them)|worried|anxious)\b/i;
let modeExtra = "";
let game = null; // { handle(text) } while a text game is running
let teachStars = 0;

const petName = () => creature.name || "Mochi";

// ---------- your friend: Mochi, Bun, Mimi or Boo ----------
const pk = () => getPet(pet.species);
function applyPet(id) {
  const def = getPet(id);
  if (document.body.dataset.pet && document.body.dataset.pet !== def.id) { stage.classList.remove("swap"); void stage.offsetWidth; stage.classList.add("swap"); setTimeout(() => stage.classList.remove("swap"), 700); }
  pet.species = def.id;
  savePet(pet);
  document.body.dataset.pet = def.id;
  $("scene").innerHTML = creature.kind === "3d" ? "" : SCENES[def.id] || "";
  if (def.id === "mochi") creature.setCharacter?.(null); else creature.setPet?.(def.id, def.name);
  creature.setAccessory(pet.equipped);
  babbler.setProfile(def.voice);
  babbler.setPitch(def.voice.pitch);
  voice.setTune(def.voice.ttsPitch);
  setNaturalVoice(def.voice.neural);
  const n = def.name;
  $("brand-name").textContent = n;
  $("who-name").textContent = n;
  $("loader-title").textContent = `Hi, I'm ${n}!`;
  $("wake").textContent = `Wake ${n} up`;
  $("stage-card").setAttribute("aria-label", `${n}'s home`);
  $("chat-card").setAttribute("aria-label", `Chat with ${n}`);
  if (!$("play-panel").hidden) buildPlayPanel();
  document.title = `${n} · Nibble`;
  if (!voiceMode) input.placeholder = `Say something to ${n}...`;
  input.dataset.pn = n;
}
let firstPick = null;
function renderFriends() {
  const list = $("friend-list");
  list.textContent = "";
  for (const id of PET_ORDER) {
    const d = PETS[id];
    const b = el("button", "pet-card");
    b.type = "button";
    b.style.setProperty("--c1", d.card.bg1); b.style.setProperty("--c2", d.card.bg2); b.style.setProperty("--c-a", d.card.a);
    b.setAttribute("aria-pressed", String(pet.species === id));
    b.setAttribute("aria-label", `${d.name}. ${d.blurb}`);
    b.insertAdjacentHTML("beforeend", PET_ART[id] || ""); // our own drawings, never user text
    b.append(el("b", "", d.name), el("span", "tag", d.tag), el("span", "trick", `✨ ${d.trick}`));
    if (pet.species === id) b.append(el("span", "here", "Your friend"));
    b.addEventListener("click", () => {
      const changed = pet.species !== id;
      applyPet(id);
      pet.picked = true; savePet(pet);
      closeSheet("friends");
      if (firstPick) { const go = firstPick; firstPick = null; go(); }
      else if (changed) {
        history = [];
        creature.trick?.();
        say(getPet(id).hello, { speak: false });
      }
    });
    list.append(b);
  }
}
function openFriends(first = false) {
  renderFriends();
  $("friends-title").textContent = first ? "Who do you want to meet?" : "Who do you want to be friends with?";
  openSheet("friends");
}

// ---------- saved chat (this browser only) ----------
const CHAT_KEY = "mochi.chat.v1";
let saved = [];
try { saved = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]"); } catch { saved = []; }
function remember(who, text) {
  if (!text || !text.trim()) return;
  saved.push({ who, text: text.slice(0, 6000) });
  saved = saved.slice(-30);
  try { localStorage.setItem(CHAT_KEY, JSON.stringify(saved)); } catch { /* storage blocked */ }
}
function restoreChat() {
  const recent = saved.slice(-14);
  if (!recent.length) return;
  for (const m of recent) {
    const { row, bubble } = addRow(m.who, m.who === "mochi" ? "" : m.text);
    row.style.animation = "none";
    if (m.who === "mochi") renderReply(bubble, m.text);
  }
  log.appendChild(el("div", "divider", "earlier chat"));
  log.scrollTop = log.scrollHeight;
}

// ---------- little helpers ----------
let scrollQueued = false;
function scrollDown() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; log.scrollTop = log.scrollHeight; });
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function heartButton(row) {
  const b = el("button", "react");
  b.type = "button";
  b.setAttribute("aria-label", "Send Mochi a heart");
  b.innerHTML = '<svg class="ic"><use href="#i-heart"/></svg>';
  b.addEventListener("click", () => {
    b.classList.add("sent");
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    showThought("🥰", { ms: 1500 });
    settle(1500);
  });
  return b;
}

function addRow(who, text = "") {
  const row = el("div", `row ${who}`);
  if (who === "mochi") row.appendChild(el("span", "avatar"));
  const bubble = el("div", "bubble", who === "mochi" ? "" : text);
  if (who !== "note") bubble.title = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (who === "mochi") { bubble.appendChild(heartButton(row)); if (text) setText(bubble, text); }
  row.appendChild(bubble);
  log.appendChild(row);
  scrollDown();
  return { row, bubble };
}

// plain text bubble; returns the bubble element so callers can change it
function addMessage(who, text) {
  remember(who, text);
  return addRow(who, text).bubble;
}

function setText(bubble, text) {
  // formatted text lives in a span at the front; the heart button (if any) stays after it
  let span = bubble.querySelector(":scope > .rich");
  if (!span) { span = el("span", "rich"); bubble.insertBefore(span, bubble.firstChild); }
  span.textContent = "";
  span.appendChild(richFragment(text));
}

// Mochi says something: shown, babbled, and optionally read aloud with a real voice
let sayAt = 0; // when the latest scripted line will appear
function say(text, { speak = true, instant = false } = {}) {
  text = emojify(text);
  remember("mochi", text);
  const { row, bubble } = addRow("mochi", "");
  if (instant) { setText(bubble, text); if (speak) voiceOut(text); return bubble; }
  const now = performance.now();
  const at = Math.max(now + THINK_MS, sayAt + 450);
  sayAt = at;
  row.classList.add("typing");
  row.setAttribute("aria-hidden", "true");
  bubble.textContent = "";
  bubble.append(...[0, 1, 2].map(() => el("i")));
  bubble.classList.add("dots");
  if (!sending) safe(() => { creature.setMood("thinking"); showThought("", { dots: true }); });
  setTimeout(() => {
    row.classList.remove("typing");
    row.removeAttribute("aria-hidden");
    bubble.classList.remove("dots");
    bubble.textContent = "";
    bubble.appendChild(heartButton(row));
    setText(bubble, text);
    scrollDown();
    if (!sending && performance.now() >= sayAt - 5) { safe(() => { if (!$("thought").querySelector(".dots").hidden) hideThought(); }); if (creature.mood === "thinking") creature.setMood(restMood()); }
    if (speak) voiceOut(text);
  }, at - now);
  return bubble;
}

function voiceOut(text) {
  if (speakAloud()) voice.speaker(speakerCbs()).end(text);
  else if (opts.babble) babbler.say(text);
  if (voiceMode) relistenSoon();
}

function note(text) {
  const { bubble } = addRow("note", text);
  return bubble;
}

// Lists become friendly cards with an emoji in front of each item.
function renderReply(bubble, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const num = /^\d+[.)]\s+/;
  const dash = /^[-*\u2022]\s+/;
  const isItem = (l) => num.test(l) || dash.test(l);
  const items = lines.filter(isItem);
  const heart = bubble.querySelector(".react");
  // a list the model wrote with its own emoji at the start of each line
  const emojiLine = (l) => /^\p{Extended_Pictographic}/u.test(l) && l.length > 3;
  const emojiItems = lines.filter(emojiLine);
  const asEmoji = items.length < 2 && emojiItems.length >= 3;
  if (items.length < 2 && !asEmoji) { setText(bubble, text); return; }
  const pick = asEmoji ? emojiLine : isItem;
  const rows = lines.filter(pick);
  bubble.classList.add("cards");
  bubble.textContent = "";
  const first = lines.findIndex(pick);
  const intro = lines.slice(0, first).join(" ");
  const outro = lines.slice(first).filter((l) => !pick(l)).join(" ");
  if (intro) { const d = el("div", "lead"); d.appendChild(richFragment(intro)); bubble.appendChild(d); }
  const wrap = el("div", "steps");
  rows.forEach((l, i) => {
    const r = el("div", "step");
    let icon, body = l;
    if (asEmoji) { const m = l.match(/^(\p{Extended_Pictographic}[\uFE0F]?)\s*(.*)$/u); icon = m[1]; body = m[2]; }
    else if (num.test(l)) { icon = keycap(i); body = l.replace(num, ""); }
    else { icon = bulletFor(i); body = l.replace(dash, ""); }
    const bd = el("div"); bd.appendChild(richFragment(body));
    r.append(el("div", "n", icon), bd);
    wrap.appendChild(r);
  });
  bubble.appendChild(wrap);
  if (outro) { const o = el("div", "lead"); o.appendChild(richFragment(outro)); o.style.marginTop = "8px"; bubble.appendChild(o); }
  if (heart) bubble.appendChild(heart);
}

// ---------- thought bubble above her head ----------
let thoughtTimer = null;
function placeThought() {
  const h = creature.headScreen();
  const t = $("thought");
  t.style.left = `${Math.max(18, Math.min(82, h.x * 100))}%`;
  t.style.top = `${Math.max(16, h.y * 100)}%`;
}
function showThought(text = "", { dots = false, ms = 0 } = {}) {
  const t = $("thought");
  clearTimeout(thoughtTimer);
  $("thought-text").textContent = text;
  t.querySelector(".dots").hidden = !dots;
  placeThought();
  t.hidden = false;
  t.style.animation = "none";
  void t.offsetWidth;
  t.style.animation = "";
  if (ms) thoughtTimer = setTimeout(hideThought, ms);
}
function hideThought() { clearTimeout(thoughtTimer); $("thought").hidden = true; }
new ResizeObserver(() => { if (!$("thought").hidden) placeThought(); }).observe(stage);

// ---------- input state ----------
function setSending(v) {
  sending = v;
  sendingSince = v ? Date.now() : 0;
  input.disabled = v;
  send.disabled = v;
  creature.setBusy(v);
  document.body.classList.toggle("busy", v);
  if (!v && !voiceMode) input.placeholder = `Say something to ${petName()}...`;
  if (!v && !matchMedia("(pointer: coarse)").matches) input.focus();
}

let chipsTok = 0;
function showChips(options, onPick) {
  const tok = ++chipsTok;
  chips.innerHTML = "";
  const wait = sayAt - performance.now();
  if (wait > 0) { setTimeout(() => { if (tok === chipsTok) showChips(options, onPick); }, wait + 60); return; }
  for (const label of options) {
    const b = el("button", "chip", label);
    b.type = "button";
    b.addEventListener("click", () => { chips.innerHTML = ""; onPick(label); });
    chips.appendChild(b);
  }
}

const stripLead = (t) => t.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "").trim();
const PROMPTS = {
  "Plan my day": "Can you help me plan my day? Ask me what I need to do.",
  "Tell me a story": "Can you tell me a short, cozy bedtime story?",
  "Quiz me": "Can you ask me a fun quick quiz question?",
  "Keep going": "Please keep going from exactly where you stopped.",
};
function starterList() {
  const h = new Date().getHours();
  const list = ["💪 Cheer me up", "📚 Homework help", "🎮 Play a game", "💭 Today's wonder"];
  if (isHungry(pet)) list.unshift(`🍪 Give ${petName()} a snack`);
  if (h >= 6 && h < 11) list.splice(2, 0, "🗓️ Plan my day");
  else if (h >= 19 || h < 5) list.splice(2, 0, "🌙 Tell me a story");
  else list.splice(2, 0, "🧠 Quiz me");
  list.push(`🤓 Teach ${petName()}`, "🌈 How am I feeling?");
  return list.slice(0, 7);
}
function showStarters() { showChips(starterList(), (label) => submit(label)); }

// ---------- pet status ----------
function restMood() { return isHungry(pet) ? "hungry" : "idle"; }
function settle(ms = 1400) { setTimeout(() => { if (creature.mood !== "thinking" && creature.mood !== "eating") creature.setMood(restMood()); }, ms); }

function renderStatus() {
  const fill = $("hunger-fill");
  fill.style.width = `${Math.round(pet.hunger)}%`;
  fill.classList.toggle("low", isHungry(pet));
  fill.parentElement.setAttribute("aria-valuenow", String(Math.round(pet.hunger)));
  $("mood-word").textContent = moodWord(pet);
  const sn = $("star-n");
  if (sn.textContent !== String(pet.stars) && sn.textContent !== "0") { const pill = $("stars"); pill.classList.remove("bump"); void pill.offsetWidth; pill.classList.add("bump"); }
  sn.textContent = String(pet.stars);
  $("who-line").textContent = isHungry(pet) ? "tummy is rumbly" : "right here with you";
}

const FOOD_LIST = ["cookie", "berry", "onigiri", "icecream"];
const FOOD_TALK = {
  cookie: ["A cookie! 🍪 The crunchy edge is the best part.", "Cookie! 🍪 Crumbs everywhere 😄"],
  berry: ["A strawberry! 🍓 So juicy and sweet.", "Berry good! 🍓😋"],
  onigiri: ["A rice ball! 🍙 Soft and squishy, just like me.", "Rice ball! 🍙😋 Thank you!"],
  icecream: ["Ooh, cold! 🍦 It makes my head go tingly. 😋", "Ice cream! 🍦🥶 So good."],
};
let lastFood = "";
function nextFood() {
  let key;
  do { key = FOOD_LIST[Math.floor(Math.random() * FOOD_LIST.length)]; } while (key === lastFood && FOOD_LIST.length > 1);
  lastFood = key;
  return key;
}

// little crumbs and sparkles that pop out of Mochi's mouth
function burst(chars, n = 4) {
  if (opts.calm) return;
  const m = creature.mouthScreen();
  for (let i = 0; i < n; i++) {
    const c = el("span", "crumb", chars[Math.floor(Math.random() * chars.length)]);
    c.style.left = `${m.x * 100}%`;
    c.style.top = `${m.y * 100}%`;
    c.style.setProperty("--dx", `${(Math.random() - 0.5) * 120}px`);
    c.style.setProperty("--dy", `${-30 - Math.random() * 70}px`);
    c.style.setProperty("--r", `${(Math.random() - 0.5) * 120}deg`);
    stage.appendChild(c);
    setTimeout(() => c.remove(), 1000);
  }
}
const CRUMBS = { cookie: ["🍪", "✨", "·"], berry: ["🍓", "✨", "💧"], onigiri: ["🍚", "✨", "·"], icecream: ["❄️", "✨", "💧"], pdf: ["📄", "✨", "📃"] };

async function giveFood(key) {
  const sn = SNACKS[key];
  feedPet(pet, sn.hunger);
  renderStatus();
  sound.poke();
  hideThought();
  await Promise.race([creature.feedSnack(key, { onBite: () => burst(CRUMBS[key], 3) }), sleep(6000)]);
  creature.setMood(restMood());
  burst(["💕", "✨"], 3);
  const lines = FOOD_TALK[key];
  const full = pet.hunger >= 95;
  say(full ? "I'm so full and happy now! 🥰 Thank you!" : lines[Math.floor(Math.random() * lines.length)]);
  creature.setMood("happy");
  settle(1600);
}

// drag-to-mouth: the snacks live on a tray in her world
const dragfeed = initDragFeed({
  stage, creature,
  onPick: () => $("file").click(),
  onDoc: (file, progress) => feed(file, { progress }),
  canDrag: () => !sending,
  isFull: () => pet.hunger >= 98,
  onFull: () => { showThought("🥰 I'm full!", { ms: 1600 }); sound.poke(); },
  onEat: async (key, phase) => {
    if (phase === "bite") { feedPet(pet, SNACKS[key].hunger); renderStatus(); sound.poke(); hideThought(); setTimeout(() => burst(CRUMBS[key], 3), 300); setTimeout(() => burst(CRUMBS[key], 3), 900); return; }
    creature.setMood(restMood());
    burst(["💕", "✨"], 3);
    const lines = FOOD_TALK[key];
    say(pet.hunger >= 95 ? "I'm so full and happy now! 🥰 Thank you!" : lines[Math.floor(Math.random() * lines.length)]);
    creature.setMood("happy"); settle(1600);
  },
});

function renderWardrobe() {
  $("wardrobe-stars").textContent = `You have ${pet.stars} stars. Chat, play, feed PDFs and visit each day to earn more.`;
  const box = $("items");
  box.innerHTML = "";
  const row = (name, right, on) => {
    const d = el("div", "item" + (on ? " on" : ""));
    d.append(el("span", null, name), right);
    box.appendChild(d);
  };
  const btn = (label, disabled, fn) => {
    const b = el("button", null, label);
    b.type = "button";
    b.disabled = disabled;
    b.addEventListener("click", fn);
    return b;
  };
  row("Nothing", btn(pet.equipped ? "Wear" : "Wearing", !pet.equipped, () => { equip(pet, null); creature.setAccessory(null); renderWardrobe(); }), !pet.equipped);
  for (const it of ITEMS) {
    if (pet.owned.includes(it.id)) {
      const on = pet.equipped === it.id;
      row(it.name, btn(on ? "Wearing" : "Wear", on, () => { equip(pet, it.id); creature.setAccessory(it.id); sound.poke(); creature.bounce(); renderWardrobe(); }), on);
    } else {
      const afford = pet.stars >= it.cost;
      row(`${it.name} (${it.cost} stars)`, btn("Buy", !afford, () => {
        if (buy(pet, it.id)) { creature.setAccessory(it.id); sound.done(); creature.bounce(); renderStatus(); renderWardrobe(); }
      }), false);
    }
  }
}
$("wardrobe-btn").addEventListener("click", () => { renderWardrobe(); openSheet("wardrobe"); });
$("wardrobe-close").addEventListener("click", () => closeSheet("wardrobe"));
$("friend-btn").addEventListener("click", () => openFriends(false));
$("room-btn").addEventListener("click", () => { opts.room = opts.room === "plain" ? "full" : "plain"; saveOpts(); applyOpts(); announce(opts.room === "plain" ? "Open space" : "Cozy room"); });
new MutationObserver(() => creature.setWorldTime?.(document.body.dataset.time)).observe(document.body, { attributes: true, attributeFilter: ["data-time"] });
$("friends-close").addEventListener("click", () => { closeSheet("friends"); if (firstPick) { const go = firstPick; firstPick = null; pet.picked = true; savePet(pet); go(); } });
const PLAY_TILES = [
  ["trick", "i-sparkle", "Trick"], ["hug", "i-hug", "Hug"], ["dance", "i-music", "Dance"], ["peekaboo", "i-peek", "Peekaboo"],
  ["@games", "i-dice", "Games"], ["@wonder", "i-bulb", "Today's wonder"],
];
function buildPlayPanel() {
  const panel = $("play-panel");
  panel.textContent = "";
  for (const [k, em, label] of PLAY_TILES) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "play-tile"; b.dataset.k = k;
    const e = document.createElement("span"); e.className = "pt-e"; e.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#${em}"/></svg>`;
    const l = document.createElement("span"); l.textContent = k === "trick" ? petTrick() : label;
    b.append(e, l);
    b.addEventListener("click", () => {
      if (k === "@games") { setPlayOpen(false); if (!sending) submit("Play a game"); return; }
      if (k === "@wonder") { setPlayOpen(false); if (!sending) submit("Today's wonder"); return; }
      creature.play?.(k); announce(`${petName()}: ${l.textContent}`);
    });
    panel.append(b);
  }
}
const petTrick = () => getPet(pet.species).trick;
function setPlayOpen(open) {
  $("play-panel").hidden = !open;
  $("trick-btn").setAttribute("aria-expanded", String(open));
  if (open) buildPlayPanel();
}
$("thought").addEventListener("click", () => { hideThought(); creature.play?.("thought"); });
$("trick-btn").addEventListener("click", () => setPlayOpen($("play-panel").hidden));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("play-panel").hidden) { setPlayOpen(false); $("trick-btn").focus(); } });
document.addEventListener("pointerdown", (e) => { if (!$("play-panel").hidden && !e.target.closest("#play-panel, #trick-btn")) setPlayOpen(false); });
$("wardrobe").addEventListener("click", (e) => { if (e.target.id === "wardrobe") closeSheet("wardrobe"); });

setInterval(() => {
  tick(pet, 1);
  renderStatus();
  updateRoom();
  if (creature.mood === "idle" && isHungry(pet)) creature.setMood("hungry");
}, 60_000);

// little unprompted bits of personality while you are around
const IDLE_THOUGHTS = ["🎵", "💭", "🍓?", "😊", "🎮?", "💕", "✨"];
setInterval(() => {
  if (document.hidden || sending || !brain || !$("thought").hidden) return;
  if (!["idle", "hungry", "sleepy"].includes(creature.mood)) return;
  const t = creature.mood === "sleepy" ? "💤" : isHungry(pet) ? "🍪?" : IDLE_THOUGHTS[Math.floor(Math.random() * IDLE_THOUGHTS.length)];
  showThought(t, { ms: 2600 });
}, 50_000);

// ---------- games and activities (all local) ----------
function award(n, why) {
  addStars(pet, n);
  renderStatus();
  if (why) say(`${why} (+${n} stars)`, { speak: false });
}

function endGame(line) {
  game = null;
  if (line) say(line);
  showStarters();
  setSending(false);
}

function startRiddle() {
  const r = RIDDLES[Math.floor(Math.random() * RIDDLES.length)];
  let hinted = false;
  say(`Riddle time! ${r.q}`);
  const menu = () => showChips(["Hint", "Give up", "Stop"], (c) => {
    if (c === "Hint") { say(hinted ? "That's all the help I have!" : `Hint: ${r.hint}`); hinted = true; menu(); }
    else if (c === "Give up") { say(`It was "${r.a[0]}". Another one?`); showChips(["Another riddle", "Stop"], (x) => (x === "Stop" ? endGame("That was fun!") : startRiddle())); }
    else endGame("Okay, that was fun!");
  });
  menu();
  game = {
    handle(text) {
      const t = text.toLowerCase().replace(/[^a-z ]/g, "").trim();
      if (r.a.some((a) => t === a || t.split(" ").includes(a))) {
        creature.setMood("happy"); creature.bounce(); sound.done(); settle();
        award(2, "You got it!");
        showChips(["Another riddle", "Stop"], (x) => (x === "Stop" ? endGame("That was fun!") : startRiddle()));
        game = { handle: () => {} };
      } else {
        say("Hmm, not quite. Want a hint?");
      }
    },
  };
}

function startRPS() {
  let wins = 0;
  say("Rock, paper, scissors! Pick one.");
  const round = () => showChips([...RPS, "Stop"], (c) => {
    if (c === "Stop") { endGame(wins ? `You won ${wins} time${wins > 1 ? "s" : ""}! Nice playing.` : "Thanks for playing!"); return; }
    const mine = RPS[Math.floor(Math.random() * 3)];
    const res = rpsResult(c, mine);
    addMessage("me", c);
    if (res === "win") { wins++; award(1); creature.setMood("curious"); say(`I picked ${mine}. You win!`); }
    else if (res === "lose") { creature.setMood("happy"); creature.bounce(); say(`I picked ${mine}. I win! 😄`); }
    else say(`We both picked ${mine}. Again?`);
    settle();
    round();
  });
  round();
  game = { handle: () => say("Tap Rock, Paper or Scissors below.", { speak: false }) };
}

function startWord() {
  const answer = WORDS[Math.floor(Math.random() * WORDS.length)];
  let tries = 0;
  say("I'm thinking of a 5-letter word. You get 6 guesses. After each guess: o means right spot, ~ means the letter is in the word but elsewhere, . means not in the word.");
  showChips(["Stop"], () => endGame(`The word was "${answer}". Come back anytime!`));
  game = {
    handle(text) {
      const g = text.toLowerCase().replace(/[^a-z]/g, "");
      if (g.length !== 5) { say("I need exactly 5 letters.", { speak: false }); return; }
      tries++;
      const res = scoreGuess(g, answer);
      addMessage("mochi", `${g.split("").join(" ")}\n${res.join(" ")}`);
      if (g === answer) {
        creature.setMood("happy"); creature.bounce(); sound.done(); settle();
        award(3, `You found it in ${tries}!`);
        endGame();
      } else if (tries >= 6) {
        endGame(`Good try! The word was "${answer}".`);
      } else {
        say(`${6 - tries} left.`, { speak: false });
      }
    },
  };
}

function startGames() {
  say("Yes! 🎮 What shall we play?");
  showChips(["Riddle", "Rock paper scissors", "Guess the word"], (c) => {
    addMessage("me", c);
    if (c === "Riddle") startRiddle();
    else if (c === "Guess the word") startWord();
    else startRPS();
  });
}

const FEEL_REPLY = {
  Great: "I love hearing that! Hold on to that feeling for a bit.",
  Okay: "Okay is good. Quiet days count too.",
  Meh: "Meh days happen. We can keep things small and easy today.",
  Sad: "I'm sorry it's a heavy day. Thank you for telling me. You don't have to carry it alone.",
  Stressed: "That sounds like a lot. Let's go one small step at a time. A slow breath can help.",
};

function startCheckin() {
  say("How are you feeling today?");
  showChips(FEELINGS, (f) => {
    addMessage("me", f);
    saveFeeling(f);
    creature.setMood(f === "Great" ? "happy" : "curious");
    say(FEEL_REPLY[f]);
    if ((f === "Sad" || f === "Stressed") && lowStreak(3)) {
      say("It has been a few tough days in a row. I'm just a small AI friend, so please think about telling someone you trust how you've been feeling.");
    }
    settle();
    showChips(["See my week", "Done"], (c) => {
      if (c === "See my week") {
        const lines = recentDays(7).map((d) => `${d.label}: ${d.feeling ?? "-"}`).join("\n");
        say(lines, { speak: false });
      }
      showStarters();
    });
  });
}

function startWonder() {
  const q = todaysWonder();
  mode = "wonder";
  modeExtra = q;
  say(`Today's wonder: ${q}`);
  setSending(false);
}

function startTeach() {
  mode = "teach";
  teachStars = 0;
  say("I'd love to learn! 🤓 Teach me anything, big or small. What's the first thing?");
  showChips(["Done teaching"], () => { mode = "chat"; say("Thank you, teacher! I learned a lot."); showStarters(); });
}

function startHomework() {
  mode = "homework";
  homeworkTurns = 4;
  say("Okay, let's do it together! What's the question or topic? I'll walk through it step by step.");
}

// ---------- talking to the brain ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function submit(text) {
  text = text.trim();
  if (!text || !brain) return;
  if (sending) { queuedText = text; return; }

  // a fixed, kind message comes first, before any game, mode or model
  const care = careLevel(text);
  if (care) {
    addMessage("me", text);
    creature.setMood("curious");
    say(care === "crisis" ? CARE_MESSAGE : CHECK_MESSAGE, { speak: false });
    gentleTurns = 4;
    settle(3000);
    return;
  }

  const shownText = text;
  text = stripLead(text);
  const chipKey = text.split(petName()).join("Mochi"); // chip labels use the friend's name
  if (game) { addMessage("me", shownText); game.handle(text); return; }
  chips.innerHTML = "";
  if (chipKey === "Give Mochi a snack") { addMessage("me", shownText); beckon(); showStarters(); return; }

  const special = {
    "Cheer me up": null,
    "Homework help": startHomework,
    "Teach Mochi": startTeach,
    "Today's wonder": startWonder,
    "Play a game": startGames,
    "How am I feeling?": startCheckin,
  }[chipKey];
  if (special) { addMessage("me", shownText); special(); return; }

  addMessage("me", shownText);
  const asked = text === "Cheer me up" ? "I'm having a bit of a rough day. Can you cheer me up?" : PROMPTS[text] || text;
  const pending = { role: "user", content: asked }; // joins the saved history only together with her answer
  const turn = ++turnSeq;

  setSending(true);
  safe(() => { $("log").setAttribute("aria-live", "off"); $("log").setAttribute("aria-busy", "true"); announce(`${petName()} is thinking`); });
  safe(() => babbler.stop());
  safe(() => stopSpeech());
  safe(() => creature.setMood("curious"));
  safe(() => creature.bounce());
  safe(() => sound.think());
  $("who-line").textContent = "thinking...";
  const typing = addRow("mochi", "");
  typing.row.classList.add("typing");
  typing.row.setAttribute("aria-hidden", "true");
  typing.bubble.textContent = "";
  typing.bubble.append(...[0, 1, 2].map(() => el("i")));
  typing.bubble.classList.add("dots");
  setTimeout(() => {
    if (sending && turn === turnSeq) { creature.setMood("thinking"); showThought("", { dots: true }); }
  }, 350);

  const started = performance.now();
  sendingSince = Date.now();
  // if the model never answers, stop waiting and let her say so
  const watchdog = setTimeout(() => { if (!finishedReply && turn === turnSeq) { console.warn("[mochi] reply took too long, cancelling"); safe(() => brain.cancel?.()); safe(() => brain.stop?.()); } }, 75_000);
  let latest = "";
  let revealed = false;
  let frameQueued = false;
  let finishedReply = false;
  let failed = false;
  let cutOff = false;
  let readSp = null;
  const bubble = typing.bubble;

  const reveal = () => {
    if (failed || turn !== turnSeq) return;
    if (!revealed) {
      revealed = true;
      hideThought();
      typing.row.classList.remove("typing");
      typing.row.removeAttribute("aria-hidden");
      bubble.classList.remove("dots");
      bubble.textContent = "";
      bubble.appendChild(heartButton(typing.row));
      creature.setMood("happy");
      if (speakAloud()) readSp = voice.speaker(speakerCbs());
    }
    const shown = emojify(latest);
    setText(bubble, shown);
    if (opts.babble && !speakAloud()) babbler.feed(shown);
    readSp?.feed(shown);
    scrollDown();
  };
  const queueRender = () => {
    if (frameQueued || !revealed) return;
    frameQueued = true;
    requestAnimationFrame(() => { frameQueued = false; if (!finishedReply && !failed) reveal(); });
  };

  try {
    const lastUser = asked;
    const excerpt = doc ? pickChunks(doc.chunks, lastUser) : "";
    if (SAD.test(asked)) gentleTurns = Math.max(gentleTurns, 2);
    const gentle = gentleTurns > 0;
    const sys = buildSystemPrompt(memory, { doc, excerpt, mode, name: petName(), kind: pk().kind, likes: pk().likes, extra: modeExtra, hunger: pet.hunger, gentle });
    const sampling = { ...samplingFor(mode, asked, { small: /1B/.test(brain.model || "") }), stop: STOP(memory.name) };
    const messages = fitContext(sys, fewShot(petName()), [...history, pending].slice(-9), brain.ctx || 2048, sampling.max_tokens + 64);
    // remind the model who it is right next to the newest message (a copy: saved history stays clean)
    const drifted = lastFlags.some((f) => ["ai-talk", "leak", "third-person", "speaker-label"].includes(f));
    if (history.length >= 4 || drifted || gentle || mode !== "chat") {
      const last = messages[messages.length - 1];
      messages[messages.length - 1] = { ...last, content: last.content + reminderFor(petName(), { mode, gentle, drifted }) };
    }
    const tidy = (t, final) => personaFilter(emojify(t), { name: petName(), mode, userText: asked, final });
    // a small model stuck in a loop repeats its own tail: stop it instead of streaming the same line again
    const looping = (t) => t.length > 160 && t.split(t.slice(-40)).length > 3;

    let gateOpen = false;
    const gate = sleep(MIN_THINK_MS).then(() => { gateOpen = true; if (latest && !failed) reveal(); });

    const result = await brain.reply(messages, (partial) => {
      if (turn !== turnSeq) return;
      latest = tidy(partial, false).text;
      if (looping(partial)) brain.stop?.();
      if (gateOpen) { if (!revealed) reveal(); else queueRender(); }
    }, sampling);
    await gate;
    gateOpen = true;
    const cleaned = tidy(result || "Hmm, my thoughts went fuzzy 😵 Can you ask me again?", true);
    lastFlags = cleaned.flags;
    if (lastFlags.length) console.info("[mochi] persona-filter:", lastFlags.join(", "));
    let finalText = cleaned.text;
    if (finalText.replace(/[^\p{L}\p{N}]/gu, "").length < 2) finalText = "Hmm, I got a bit tangled up there 😵 Could you say that another way?";
    latest = finalText;
    if (!revealed) reveal();
    finishedReply = true;
    renderReply(bubble, finalText);
    announce(petName() + " says: " + finalText.replace(/[*_#`>~]/g, "").slice(0, 300));
    if (opts.babble && !speakAloud()) { babbler.feed(finalText); babbler.end(); }
    const feel = firstEmoji(finalText);
    if (feel) showThought(feel, { ms: 2200 });
    readSp?.end(finalText);
    readSp = null;
    history.push(pending, { role: "assistant", content: finalText.length > 900 ? finalText.slice(0, 900).replace(/[^.!?\n]*$/, "") : finalText });
    if (history.length > 8) history = history.slice(-8);
    if (gentleTurns > 0) gentleTurns--;
    remember("mochi", finalText);
    addStars(pet, 1);

    if (mode === "wonder") {
      if (!dailyDone("wonder")) { markDaily("wonder"); addStars(pet, 2); note("+2 stars for today's wonder"); }
      mode = "chat";
    } else if (mode === "homework") {
      if (--homeworkTurns <= 0) mode = "chat";
    } else if (mode === "teach" && teachStars < 6) {
      teachStars += 2;
      addStars(pet, 2);
    }
    renderStatus();
    failStreak = 0;
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    settle(1800);
  } catch (err) {
    console.error(err);
    failed = true;
    finishedReply = true;
    failStreak++;
    retryText = text;
    readSp?.stop();
    readSp = null;
    safe(() => babbler.stop());
    safe(() => hideThought());
    typing.row.classList.remove("typing");
    bubble.classList.remove("dots");
    typing.row.removeAttribute("aria-hidden");
    const partial = (latest || "").trim();
    if (partial.length > 20) {
      // keep what she managed to say, and let the person tap "Keep going"
      bubble.textContent = "";
      bubble.appendChild(heartButton(typing.row));
      setText(bubble, partial + " …");
      history.push(pending, { role: "assistant", content: partial });
      if (history.length > 8) history = history.slice(-8);
      remember("mochi", partial);
      cutOff = true;
    } else {
      bubble.textContent = "Oh no, my brain tripped over something 😵 Try again in a moment?";
    }
    safe(() => announce(bubble.textContent));
    safe(() => creature.setMood("curious"));
  } finally {
    clearTimeout(watchdog);
    setSending(false); // first, so nothing below can leave the input locked
    safe(() => {
      $("log").setAttribute("aria-live", "polite"); $("log").removeAttribute("aria-busy");
      renderStatus();
      if (voiceMode) relistenSoon();
      if (failed && !cutOff) {
        const stuck = failStreak >= 2;
        if (stuck) note("I keep tripping. If it stays like this, restarting me usually helps.");
        showChips(stuck ? ["Try again", "Restart me", "Something else"] : ["Try again", "Something else"], (c) => { if (c === "Try again") { failStreak = 0; submit(retryText); } else if (c === "Restart me") location.reload(); else showStarters(); });
      } else if (cutOff || brain.lastFinish === "length") showChips(["Keep going", "That's enough"], (c) => (c === "Keep going" ? submit(c) : showStarters()));
      else if (mode === "teach") showChips(["Done teaching"], () => { mode = "chat"; say("Thank you, teacher! I learned a lot."); showStarters(); });
      else if (history.length <= 2) showStarters();
    });
    if (queuedText) { const t = queuedText; queuedText = null; setTimeout(() => submit(t), 0); }
  }
}

// ---------- voice chat (full-screen, hands-free) ----------
let vcTurn = 0, vcLatest = "", vcPending = null, vcSp = null, vcPushed = 0;
const VC_ERR = "Oops, my brain tripped. Can you say that again?";
async function askVoice(text, h) {
  const turn = vcTurn = ++turnSeq;
  vcLatest = ""; vcPending = null;
  const t0 = performance.now(), gateWait = () => sleep(Math.max(0, THINK_MS - (performance.now() - t0)));
  const speakAll = (msg) => {
    vcLatest = msg;
    h.onCaption(msg);
    const sp = vcSp = voice.speaker({ onStart: () => h.onSpeakStart(), onEnd: () => { if (turn === vcTurn) h.onSpoken(msg); } });
    sp.end(msg);
  };
  const care = careLevel(text);
  if (care) { gentleTurns = 4; await gateWait(); if (turn !== vcTurn) return; speakAll(care === "crisis" ? CARE_MESSAGE : CHECK_MESSAGE); return; }
  if (!brain) { await gateWait(); if (turn !== vcTurn) return; speakAll(VC_ERR); return; }
  const pending = vcPending = { role: "user", content: text };
  if (SAD.test(text)) gentleTurns = Math.max(gentleTurns, 2);
  const gentle = gentleTurns > 0;
  const sys = buildSystemPrompt(memory, { name: petName(), kind: pk().kind, likes: pk().likes, hunger: pet.hunger, gentle, voice: true });
  const longAsk = /\b(story|explain|tell me about|how does|why do|why does|what is|teach)\b/i.test(text);
  const sampling = { ...samplingFor("chat", text, { small: /1B/.test(brain.model || "") }), max_tokens: longAsk ? 240 : 130, stop: STOP(memory.name) };
  const messages = fitContext(sys, [], [...history, pending].slice(-9), brain.ctx || 2048, sampling.max_tokens + 64);
  const sp = vcSp = voice.speaker({ onStart: () => { if (turn === vcTurn) h.onSpeakStart(); }, onEnd: () => { if (turn === vcTurn) h.onSpoken(vcLatest); } });
  const tidy = (t, final) => spokenize(personaFilter(emojify(t), { name: petName(), mode: "chat", userText: text, final }).text);
  try {
    const result = await brain.reply(messages, (partial) => {
      if (turn !== vcTurn) return;
      vcLatest = tidy(partial, false);
      if (performance.now() - t0 < THINK_MS) return;
      h.onCaption(vcLatest);
      sp.feed(vcLatest);
    }, sampling);
    await gateWait();
    if (turn !== vcTurn) return;
    let final = tidy(result || "", true) || "Hmm, my thoughts went fuzzy. Can you say that again?";
    if (brain.lastFinish === "length") final += " Want me to keep going?";
    vcLatest = final;
    h.onCaption(final);
    history.push(pending, { role: "assistant", content: final });
    vcPushed += 2;
    if (history.length > 8) history = history.slice(-8);
    if (gentleTurns > 0) gentleTurns--;
    addStars(pet, 1); renderStatus();
    sp.end(final);
  } catch (err) {
    console.error(err);
    if (turn !== vcTurn) return;
    const part = (vcLatest || "").trim();
    const final = part.length > 20 ? part : VC_ERR;
    if (part.length > 20) { history.push(pending, { role: "assistant", content: part }); vcPushed += 2; }
    vcLatest = final; h.onCaption(final);
    sp.end(final);
  }
}
function abortVoice() {
  const said = (vcLatest || "").trim();
  const wasLive = vcTurn === turnSeq;
  vcTurn = -1;
  try { brain?.cancel?.(); } catch { /* ignore */ }
  try { voice.stop(); } catch { /* ignore */ }
  vcSp = null;
  if (wasLive && vcPending && said && !history.includes(vcPending)) {
    history.push(vcPending, { role: "assistant", content: said + " (you jumped in)" });
    vcPushed += 2;
    if (history.length > 8) history = history.slice(-8);
  }
  return said;
}
let creatureHome = null;
const vchat = createVoiceChat({
  voice, creature,
  ask: askVoice,
  abort: abortVoice,
  hooks: {
    name: () => petName(),
    hello: () => `Hi${memory.name ? " " + memory.name : ""}! I'm listening.`,
    announce,
    mount(stageEl) { const c = $("creature"); creatureHome = { parent: c.parentNode, next: c.nextSibling }; stageEl.appendChild(c); creature.setPaused?.(false); },
    unmount() { const c = $("creature"); if (creatureHome) creatureHome.parent.insertBefore(c, creatureHome.next); creatureHome = null; },
    onOpen() { vcPushed = 0; stopSpeech(); babbler.stop(); },
    onThinking() { sound.think(); },
    onKeep(turns) {
      const mins = turns.length;
      note(`🎤 Voice chat with ${petName()}`);
      for (const t of turns) { const text = t.text + (t.interrupted ? " …" : ""); if (t.who === "me") addMessage("me", text); else { const b = addMessage("mochi", text); } }
      scrollDown();
    },
    onDiscard() { if (vcPushed) history = history.slice(0, Math.max(0, history.length - vcPushed)); vcPushed = 0; },
  },
});
if (voice.supportsListening && voice.supportsSpeech) {
  $("talk-btn").hidden = false;
  $("talk-btn").addEventListener("click", () => openVoiceChat());
}
const openVoiceChat = () => { if (!brain || sending || input.disabled) return; closeSettingsIfOpen(); vchat.open(); };
function closeSettingsIfOpen() { if (!$("settings").hidden) toggleSettings(false); }

let onboardingHandler = null;
function handleText(t) {
  if (onboardingHandler) { const h = onboardingHandler; onboardingHandler = null; h(t); }
  else submit(t);
}

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = input.value;
  if (!t.trim()) return;
  input.value = "";
  handleText(t);
});

// ---------- settings ----------
const settingsBtn = $("settings-btn");
function toggleSettings(open) {
  const show = open ?? $("settings").hidden;
  $("settings").hidden = !show;
  settingsBtn.setAttribute("aria-expanded", String(show));
}
settingsBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleSettings(); });
document.addEventListener("click", (e) => { if (!$("settings").hidden && !$("settings").contains(e.target)) toggleSettings(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { toggleSettings(false); for (const id of ["wardrobe", "about", "friends"]) if (!$(id).classList.contains("hidden")) closeSheet(id); } });

function applyOpts() {
  babbler.setEnabled(opts.babble);
  sound.setEnabled(opts.sound);
  document.body.classList.toggle("calm", opts.calm);
  creature.setCalm(opts.calm);
  creature.setRoom?.(opts.room);
  const rb = $("room-btn");
  if (rb) { rb.textContent = opts.room === "plain" ? "Open space" : "Cozy room"; rb.setAttribute("aria-pressed", String(opts.room !== "plain")); rb.setAttribute("aria-label", opts.room === "plain" ? "Room: open space. Tap to go to the cozy room" : "Room: cozy room. Tap to go to the open space"); }
  $("opt-babble").checked = opts.babble;
  $("opt-read").checked = opts.read;
  $("opt-sound").checked = opts.sound;
  $("opt-calm").checked = opts.calm;
  $("opt-pixel").checked = opts.pixel;
  creature.setPixel(opts.pixel);
  document.body.classList.toggle("pixel", opts.pixel);
  safe(() => dragfeed.restyle());
  document.body.classList.toggle("large", opts.large);
  $("opt-large").checked = opts.large;
  $("opt-volume").value = String(opts.volume);
  sound.setVolume(opts.volume / 100);
  voice.setVoice(opts.voiceName);
  voice.setPitch(opts.pitch / 100);
  $("opt-pitch").value = String(opts.pitch);
  babbler.setVolume(opts.volume / 100);
}
for (const [id, key] of [["opt-babble", "babble"], ["opt-read", "read"], ["opt-sound", "sound"], ["opt-calm", "calm"], ["opt-pixel", "pixel"], ["opt-large", "large"]]) {
  $(id).addEventListener("change", (e) => {
    opts[key] = e.target.checked;
    saveOpts();
    applyOpts();
    if (key === "read" && !opts.read) stopSpeech();
    if (key === "babble" && opts.babble) babbler.say("hello hello");
  });
}
if (!voice.supportsSpeech) $("opt-read").closest("label").hidden = true;
// voice choice and cuteness
function fillVoices() {
  const sel = $("opt-voice");
  const names = voice.listVoices();
  sel.length = 1;
  for (const n of names) { const o = document.createElement("option"); o.value = n; o.textContent = n.replace(/^Microsoft |^Google /, ""); sel.appendChild(o); }
  sel.value = names.includes(opts.voiceName) ? opts.voiceName : "";
}
if (voice.supportsSpeech) {
  fillVoices();
  speechSynthesis.addEventListener?.("voiceschanged", fillVoices);
  const sample = () => { stopSpeech(); voice.speaker(speakerCbs()).end(`Hi, I'm ${petName()}! Do you like my voice?`); };
  $("opt-voice").addEventListener("change", (e) => { opts.voiceName = e.target.value; saveOpts(); applyOpts(); sample(); });
  $("opt-pitch").addEventListener("input", (e) => { opts.pitch = Number(e.target.value); saveOpts(); applyOpts(); });
  $("opt-pitch").addEventListener("change", sample);
} else $("voice-row").hidden = true;
$("opt-volume").addEventListener("input", (e) => { opts.volume = Number(e.target.value); saveOpts(); applyOpts(); });
$("opt-volume").addEventListener("change", () => sound.poke());

// Mochi's voice pack: a one-time download you can see, cancel and delete
if (voice.supportsSpeech && naturalSupported() && packsSupported() && (!DEMO || params.has("packs"))) {
  $("natural-row").hidden = false;
  const note = $("natural-note"), live = $("pack-live"), bar = $("pack-progress"), stateEl = $("pack-state");
  const phone = matchMedia("(pointer: coarse)").matches;
  const variantEl = () => document.querySelector('input[name="pack-variant"]:checked').value;
  document.querySelector('input[name="pack-variant"][value="better"]').checked = true;
  let abort = null;
  const show = (id, on) => { $(id).hidden = !on; };
  async function refresh() {
    const st = await packStatus("voice");
    const busy = !!abort;
    stateEl.textContent = busy ? "Downloading" : st.installed ? `Installed · ${fmtMB(st.bytes)}` : "Not installed";
    show("pack-dl", !st.installed && !busy); show("pack-cancel", busy);
    show("pack-sample", st.installed && !busy); show("pack-del", st.installed && !busy);
    show("pack-use", st.installed && !busy); show("pack-variants", !st.installed && !busy);
    bar.hidden = !busy;
    if (st.installed && !busy) live.textContent = "Works offline. It stays on this device until you delete it.";
    else if (!busy && !live.textContent) live.textContent = "";
    return st;
  }
  async function useIt() {
    try {
      setNaturalVoice(pk().voice.neural);
      await loadNatural();
      voice.natural = true;
      note.textContent = 'On. Turn on "Read replies out loud" to hear it.';
    } catch (err) {
      console.warn("[mochi] voice pack unavailable", err);
      voice.natural = false;
      const missing = String(err?.message).includes("missing");
      // only a missing pack turns the setting off; any other hiccup keeps it on and tries again in a moment
      if (missing) { opts.natural = false; $("opt-natural").checked = false; saveOpts(); }
      else setTimeout(() => { if (opts.natural && !voice.natural) useIt(); }, 4000);
      note.textContent = missing ? "The voice pack needs downloading again." : "Her voice is warming up. I'll use the built-in one for a moment.";
    }
  }
  let autoRun = false;
  $("pack-dl").addEventListener("click", async () => {
    const variant = variantEl();
    abort = new AbortController();
    live.textContent = "Starting...";
    bar.value = 0;
    refresh();
    try {
      await packInstall("voice", variant, { signal: abort.signal, onProgress: ({ done, total }) => {
        bar.value = Math.round((done / total) * 100);
        live.textContent = `${fmtMB(done)} of ${fmtMB(total)}`;
      } });
      abort = null;
      live.textContent = "All done! Her new voice is ready.";
      opts.natural = true; saveOpts(); $("opt-natural").checked = true;
      try { localStorage.removeItem("mochi.natural.off"); } catch { /* ignore */ }
      await refresh();
      await useIt();
      if (!autoRun) $("pack-sample").click();
      else { autoRun = false; safe(() => { addRow("note", "My new voice is ready 🎙️"); announce("Voice pack ready"); }); }
    } catch (err) {
      const cancelled = err?.name === "AbortError";
      abort = null; autoRun = false;
      live.textContent = cancelled ? "Cancelled. Nothing was kept." : err?.code === "space" ? "Not enough free space on this device for the voice pack." : "The download didn't finish. Check your connection and try again.";
      await refresh();
    }
  });
  $("pack-cancel").addEventListener("click", () => { try { localStorage.setItem("mochi.pack.auto", "off"); } catch { /* ignore */ } abort?.abort(); });
  $("pack-sample").addEventListener("click", async () => {
    stopSpeech();
    if (!voice.natural) await useIt();
    voice.unlock?.();
    voice.speaker({}).end(`Hi, I'm ${petName()}! Do you like my voice?`);
  });
  $("pack-del").addEventListener("click", async () => {
    try { localStorage.setItem("mochi.pack.auto", "off"); } catch { /* ignore */ }
    voice.natural = false; opts.natural = false; $("opt-natural").checked = false; saveOpts();
    try { localStorage.removeItem("mochi.natural.off"); } catch { /* ignore */ }
    unloadNatural();
    await packRemove("voice");
    live.textContent = "Deleted. The space is free again.";
    await refresh();
  });
  $("opt-natural").addEventListener("change", async (e) => {
    opts.natural = e.target.checked; saveOpts();
    try { opts.natural ? localStorage.removeItem("mochi.natural.off") : localStorage.setItem("mochi.natural.off", "1"); } catch { /* ignore */ }
    if (opts.natural) await useIt(); else { voice.natural = false; note.textContent = "Using the built-in voice"; }
  });
  refresh().then((st) => {
    // once the pack is installed it is the voice, unless you switched it off yourself
    let userOff = false; try { userOff = localStorage.getItem("mochi.natural.off") === "1"; } catch { /* ignore */ }
    if (st.installed && !userOff && !opts.natural) { opts.natural = true; saveOpts(); }
    $("opt-natural").checked = opts.natural && st.installed;
    if (opts.natural && st.installed) useIt(); else if (opts.natural) { opts.natural = false; saveOpts(); }
    // the voice pack comes along with setup: fetched once in the background, never again once you delete or cancel it
    let off = false; try { off = localStorage.getItem("mochi.pack.auto") === "off"; } catch { /* ignore */ }
    if (!st.installed && !off && !DEMO && navigator.onLine !== false && !navigator.connection?.saveData) { autoRun = true; safe(() => addRow("note", "I'm fetching my voice in the background (about 45 MB, just this once).")); $("pack-dl").click(); }
    if (!st.installed && !off && params.has("autopack")) { autoRun = true; $("pack-dl").click(); }
  });
}
applyOpts();

// ---------- about, and forgetting everything ----------
let lastFocus = null;
function openSheet(id) {
  lastFocus = document.activeElement;
  const s = $(id);
  s.classList.remove("hidden");
  $("app").inert = true;
  const h = s.querySelector("h2");
  if (h) { h.tabIndex = -1; h.focus(); } else s.querySelector("button")?.focus();
}
function closeSheet(id) {
  $(id).classList.add("hidden");
  if (["wardrobe", "about", "friends"].every((k) => $(k).classList.contains("hidden"))) $("app").inert = false;
  lastFocus?.focus?.();
}
$("about-btn").addEventListener("click", () => { toggleSettings(false); openSheet("about"); });
$("about-close").addEventListener("click", () => closeSheet("about"));
$("about").addEventListener("click", (e) => { if (e.target.id === "about") closeSheet("about"); });
let armed = null;
$("forget-btn").addEventListener("click", (e) => {
  const b = e.currentTarget;
  if (!armed) {
    b.textContent = "Tap again to be sure";
    b.classList.add("armed");
    armed = setTimeout(() => { armed = null; b.textContent = "Forget everything"; b.classList.remove("armed"); }, 4000);
    return;
  }
  try { Object.keys(localStorage).filter((k) => k.startsWith("mochi.") && k !== "mochi.loading.v1").forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
  location.reload();
});

// ---------- listening (Talk button = voice chat) ----------
if (voice.supportsListening) {
  const mic = $("mic-btn");
  mic.hidden = false;
  let rec = null;
  let inputWasDisabled = false;
  let quiet = 0; // consecutive times nobody said anything
  isListening = () => !!rec;
  const stopUi = () => {
    rec = null;
    mic.classList.remove("live");
    $("listen-badge").hidden = true;
    creature.setListening(false);
    input.placeholder = `Say something to ${petName()}...`;
    if (!sending) input.disabled = inputWasDisabled;
  };
  const exitVoiceMode = (msg) => {
    voiceMode = false;
    clearInterval(relistenTimer);
    mic.classList.remove("on");
    mic.setAttribute("aria-pressed", "false"); mic.setAttribute("aria-label", "Talk to Mochi");
    const r = rec;
    if (r) { stopUi(); r.cancel(); }
    input.value = "";
    if (msg) note(msg);
  };
  beginListen = () => {
    if (rec || sending || !brain || input.disabled) return;
    inputWasDisabled = input.disabled;
    babbler.stop();
    stopSpeech();
    input.value = "";
    mic.classList.add("live");
    $("listen-badge").hidden = false;
    creature.setListening(true);
    input.placeholder = "I'm listening...";
    let handled = false;
    rec = voice.listen({
      onInterim: (t) => { input.value = t; },
      onFinal: (t) => { handled = true; quiet = 0; input.value = ""; stopUi(); handleText(t); },
      onError: (kind) => {
        if (handled) return;
        stopUi();
        input.value = "";
        if (kind === "denied") exitVoiceMode("I need your OK to use the microphone. You can allow it in your browser's address bar.");
        else if (kind === "nospeech") {
          if (voiceMode && ++quiet < 2) { relistenSoon(); return; }
          quiet = 0;
          exitVoiceMode(voiceMode ? "I'll wait quietly. Tap the mic whenever you want to chat 🎤" : "I didn't catch anything that time. Tap the mic and try again?");
        } else exitVoiceMode("The microphone didn't work this time. You can always type instead.");
      },
      onEnd: () => { if (rec) stopUi(); },
    });
    if (!rec) stopUi();
  };
  mic.addEventListener("click", () => {
    if (voiceMode) { exitVoiceMode(); return; }
    if (rec) { rec.stop(); return; }
    if (sending || !brain || input.disabled) return;
    if (voice.supportsSpeech) { openVoiceChat(); return; }
    if (false) {
      voiceMode = true;
      quiet = 0;
      mic.classList.add("on");
      mic.setAttribute("aria-pressed", "true"); mic.setAttribute("aria-label", "Stop listening"); announce("Listening");
      note("Voice chat is on. Just talk, and tap the mic again to stop 🎤");
    }
    beginListen();
  });
}

// ---------- getting to know you ----------
function runOnboarding(step = 0) {
  if (step >= ONBOARDING.length) {
    saveMemory(memory);
    say(`Thank you ${memory.name}! 🎉 Ask me anything, or tap one of these.`);
    creature.setMood("happy");
    creature.bounce();
    sound.hello();
    settle();
    showStarters();
    setSending(false);
    return;
  }
  const q = ONBOARDING[step];
  say(q.ask.replace("{name}", memory.name).replace("I'm Mochi", `I'm ${petName()}`));
  const answer = (value) => {
    let v = value.trim();
    if (q.key === "name") {
      const n = cleanName(v);
      addMessage("me", v);
      if (!n) { say("Hehe, I didn't quite catch a name there. What should I call you?"); onboardingHandler = (text) => text.trim() && answer(text); return; }
      memory.name = n;
      runOnboarding(step + 1);
      return;
    }
    memory[q.key] = v;
    addMessage("me", v);
    runOnboarding(step + 1);
  };
  if (q.options) {
    input.disabled = true;
    send.disabled = true;
    showChips(q.options, answer);
  } else {
    chips.innerHTML = "";
    input.disabled = false;
    send.disabled = false;
    input.focus();
    onboardingHandler = (text) => text.trim() && answer(text);
  }
}

function greetReturning(visit) {
  let line = `Welcome back, ${memory.name}! 💕 I missed you. What shall we do today?`;
  if (visit && visit.hoursAway > 6 && isHungry(pet)) line = `${memory.name}, you're back! My tummy is a little rumbly. Could I have a snack?`;
  else if (visit && visit.streak > 1) line += ` That's ${visit.streak} days in a row!`;
  if (visit && visit.bonus) line += ` I saved you ${visit.bonus} bonus stars.`;
  if (isBedtime()) line = `🥱 It's pretty late, ${memory.name}. I'm a little sleepy, but I'm happy you're here.`;
  say(line);
  sound.hello();
  showStarters();
  setSending(false);
}

function start() {
  stopLoading();
  loader.classList.add("hidden");
  $("app").hidden = false;
  creature.setPaused(false);
  const visit = checkIn(pet);
  updateRoom();
  creature.setAccessory(pet.equipped);
  renderStatus();
  if (isHungry(pet)) creature.setMood("hungry");
  else if (isBedtime() && memory.name) creature.setMood("sleepy");
  creature.bounce();
  const go = () => { if (memory.name) { restoreChat(); greetReturning(visit); } else runOnboarding(0); };
  if (!pet.picked && !memory.name) { firstPick = go; openFriends(true); } else go();
}

// ---------- feeding Mochi a PDF ----------
async function feed(file, ui) {
  if (sending || !brain) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    say("I can only nibble PDFs for now 📄 Do you have one?", { speak: false });
    return;
  }
  if (file.size > MAX_BYTES) {
    say("Oof, that one is too big for my tummy 😵 (25 MB max). Try a smaller one?", { speak: false });
    return;
  }
  chips.innerHTML = "";
  setSending(true);
  sound.poke();
  addMessage("me", `Here you go: ${file.name}`);
  const status = addRow("mochi", "😋 Munching...").bubble;
  // the little eating movie plays while the file is read
  const eatenAnim = ui ? Promise.resolve() : creature.feedSnack("pdf", { onBite: () => burst(CRUMBS.pdf, 4) });
  const prog = (p) => ui?.progress?.(p);
  const bar = el("div", "progress");
  const fill = el("i");
  bar.appendChild(fill);
  status.appendChild(bar);
  let lastBurst = 0;
  const setStatus = (t, pct) => { setText(status, t); fill.style.width = `${pct}%`; prog(pct / 100); if (ui && Date.now() - lastBurst > 700) { lastBurst = Date.now(); burst(CRUMBS.pdf, 2); } scrollDown(); };

  try {
    console.info("[mochi] reading", file.name, file.size);
    const { text, pages, read } = await extractText(file, {
      onPage: (i, n) => setStatus(`Chewing page ${i} of ${n}...`, Math.round((i / n) * 60)),
    });
    console.info("[mochi] extracted", text.length, "characters");
    await Promise.race([eatenAnim, sleep(5000)]);
    if (text.length < 80) {
      setText(status, "I can't find any words in this PDF 🤔 It might be a scan or pictures. Could you try another one?");
      bar.remove();
      creature.setMood("curious");
      return;
    }
    const chunks = chunkText(text, 1500).slice(0, 60);
    // quick notes without the model: the first sentence of a handful of evenly spread parts
    const take = Math.min(6, chunks.length);
    const notes = Array.from({ length: take }, (_, i) => lead(chunks[Math.floor((i * chunks.length) / take)]));
    const pieces = (text.match(/[^.!?]+[.!?]+/g) || [text]).reduce((acc, s) => {
      const last = acc[acc.length - 1];
      if (last && last.length + s.length < 240) acc[acc.length - 1] = last + s;
      else acc.push(s.trim());
      return acc;
    }, []).slice(0, 80);
    doc = { name: file.name, summary: "", notes, chunks, pieces };
    $("feed-name").textContent = file.name;
    $("feed-row").hidden = false;
    $("read-btn").hidden = !voice.supportsSpeech;

    setStatus("Tasty! 😋 Let me think about what I just ate...", 70);
    creature.setMood("thinking");
    let summary = "";
    try {
      const messages = [
        { role: "system", content: buildSystemPrompt(memory, { doc, mode: "summary", name: petName(), kind: pk().kind, likes: pk().likes, hunger: pet.hunger }) },
        { role: "user", content: "Tell me the main points of this file as 3 to 5 short numbered points." },
      ];
      summary = await Promise.race([
        brain.reply(messages, (partial) => setStatus(partial.length > 20 ? "Putting it together..." : "Mmm...", 70 + Math.min(28, partial.length / 6)), samplingFor("summary")),
        sleep(120_000).then(() => { brain.cancel?.(); throw new Error("summary-timeout"); }),
      ]);
    } catch (err) {
      console.warn("[mochi] summary skipped:", err);
    }
    let finalText = summary || notes.map((n, i) => `${i + 1}. ${n}`).join("\n");
    if (read < pages) finalText += `\nI only read the first ${read} of ${pages} pages.`;
    doc.summary = summary || notes.join(" ");
    bar.remove();
    renderReply(status, finalText);
    remember("mochi", finalText);
    history.push({ role: "user", content: `I gave you a file called ${file.name}.` }, { role: "assistant", content: `I read ${file.name}. ${doc.summary}`.slice(0, 900) });
    history = history.slice(-8);
    feedPet(pet, 30);
    addStars(pet, 5);
    renderStatus();
    showThought("😋 +5 ⭐", { ms: 2400 });
    say("That was yummy! 😋 Ask me anything about it, or tap Read it to me.");
    note("+5 stars for a PDF snack");
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    settle();
    showChips(["What's the main idea?", "Explain it simply", "Quiz me on it", "Something else"], (c) => (c === "Something else" ? showStarters() : submit(c)));
  } catch (err) {
    console.error("[mochi] pdf failed", err);
    bar.remove();
    const offline = /timeout|Failed to fetch|import/i.test(String(err?.message || err));
    setText(status, offline
      ? "I couldn't open my PDF-reading glasses 🤓 They need the internet the first time. Check your connection and try again?"
      : "Oh no, I couldn't read that one 😢 Want to try another PDF?");
    creature.setMood("curious");
  } finally {
    prog(1);
    setSending(false);
  }
}

// choosing or dropping a PDF puts it in the little box; she eats it when you carry it to her mouth
function stageFile(file, at) {
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { say("I can only nibble PDFs for now 📄 Do you have one?", { speak: false }); return; }
  if (file.size > MAX_BYTES) { say("Oof, that one is too big for my tummy 😵 (25 MB max). Try a smaller one?", { speak: false }); return; }
  if (sending) return;
  dragfeed.stageDoc(file);
  showThought("📄 To my mouth!", { ms: 2600 });
  // dropped right on her face: feed it straight away
  const m = at && creature.mouthPx?.();
  if (m && Math.hypot(at.x - m.x, at.y - m.y) < Math.max(m.R * 1.1, 56)) setTimeout(() => dragfeed.offerDoc(), 150);
}
function beckon() {
  const t = dragfeed.tray;
  t.classList.remove("beckon"); void t.offsetWidth; t.classList.add("beckon");
  setTimeout(() => t.classList.remove("beckon"), 2400);
}
$("file").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  stageFile(f);
});
window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragging"); });
window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("dragging"); });
window.addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  stageFile(e.dataTransfer?.files?.[0], { x: e.clientX, y: e.clientY });
});

// read the PDF aloud, piece by piece
let stopReading = null;
$("read-btn").addEventListener("click", () => {
  if (stopReading) { stopReading(); return; }
  if (!doc?.pieces?.length) return;
  $("read-btn").textContent = "Stop reading";
  const cbs = speakerCbs();
  stopReading = voice.readAll(doc.pieces, {
    onStart: cbs.onStart,
    onWord: cbs.onWord,
    onEnd: () => { stopReading = null; $("read-btn").textContent = "Read it to me"; },
  });
});

// ---------- photo sticker ----------
$("photo-btn").addEventListener("click", async () => {
  const shot = creature.snapshot?.();
  if (!shot) { say("Photos need the 3D version, and this browser is using the flat one.", { speak: false }); return; }
  creature.bounce();
  const pad = 36;
  const W = shot.width + pad * 2;
  const H = shot.height + pad * 2 + 70;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = getComputedStyle(document.body).getPropertyValue("--bg") || "#fff6f3";
  g.fillRect(0, 0, W, H);
  g.shadowColor = "#fff";
  g.shadowBlur = 0;
  for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6], [-4, -4], [4, 4], [-4, 4], [4, -4]]) {
    g.shadowOffsetX = dx * 2; g.shadowOffsetY = dy * 2;
    g.drawImage(shot, pad - dx * 2, pad - dy * 2);
  }
  g.shadowOffsetX = g.shadowOffsetY = 0;
  g.drawImage(shot, pad, pad);
  g.fillStyle = "#4a3b47";
  g.font = "600 34px system-ui, sans-serif";
  g.textAlign = "center";
  g.fillText(petName(), W / 2, H - 40);
  g.font = "22px system-ui, sans-serif";
  g.fillStyle = "#8c7a86";
  g.fillText(new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }), W / 2, H - 12);
  const url = c.toDataURL("image/png");
  const b = addMessage("mochi", "Say cheese! 📸");
  const img = document.createElement("img");
  img.src = url;
  img.alt = `Sticker of ${petName()}`;
  const a = document.createElement("a");
  a.href = url;
  a.download = `${petName().toLowerCase().replace(/\s+/g, "-")}-sticker.png`;
  a.textContent = "Save picture";
  b.insertBefore(img, b.firstChild);
  b.appendChild(a);
  scrollDown();
  sound.done();
  showThought("📸", { ms: 1000 });
});

// ---------- wake-up screen ----------
setupTiles(DEMO);

function fakeLoad() {
  // demo mode: pretend to wake up so the screen can be seen
  let p = 0;
  const hold = params.has("hold") ? performance.now() + 3500 : 0;
  const t = setInterval(() => {
    p += 0.018;
    if (hold && performance.now() < hold && p > 0.47) p = 0.47;
    progress(Math.min(1, p), "demo mode: nothing is downloaded");
    if (p >= 1) { clearInterval(t); brain = createDemoBrain(); start(); }
  }, 80);
}

$("wake").addEventListener("click", async () => {
  sound.poke(); // unlocks audio on first click
  babbler.unlock();
  voice.unlock();
  $("wake").disabled = true;

  if (DEMO) { showLoading(); fakeLoad(); return; }

  const altBtn = $("wake-alt");
  const offerLight = (msg) => {
    showError(msg);
    altBtn.hidden = false;
    altBtn.scrollIntoView?.({ block: "center", behavior: "smooth" });
    altBtn.onclick = () => { altBtn.hidden = true; $("wake").disabled = true; showLoading(); fakeLoad(); };
  };
  const phoneLike = isIOS() || matchMedia("(pointer: coarse)").matches;

  if (!hasWebGPU()) {
    offerLight(isIOS()
      ? "My brain needs WebGPU, which comes with iOS 26 or newer. Update your iPhone, or play with my lighter self for now."
      : "This browser can't wake me up yet. Open me in a recent Chrome or Edge, or play with my lighter self for now.");
    return;
  }

  showLoading();
  const ctx = matchMedia("(pointer: coarse)").matches ? 3072 : 4096;
  const attempt = async (id) => createLLMBrain(id, (p, text) => progress(p, text), { ctx });
  try {
    try {
      brain = await attempt(chosenModel());
    } catch (err) {
      // phones: quietly try the tiniest brain once before giving up
      const tiny = await tinyModel();
      if (!phoneLike || chosenModel() === tiny) throw err;
      console.warn("[nibble] retrying with the tiny model", err);
      brain = await attempt(tiny);
    }
    progress(1, "ready");
    await sleep(500);
    start();
  } catch (err) {
    console.error(err);
    offerLight(phoneLike
      ? "My brain didn't fit on this phone this time. Close other apps and try again, or play with my lighter self."
      : "I couldn't wake up this time. Your browser or graphics chip may not support me. Try Cozy, or Chrome or Edge on a computer, or play with my lighter self.");
  }
});

// iPhone/iPad: Safari can clear site data after about a week unless the app is on the Home Screen
(async () => {
  try { await navigator.storage?.persist?.(); } catch { /* ignore */ }
  try {
    const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    if (!isIOS() || standalone || DEMO || localStorage.getItem("nibble.iostip") === "1") return;
    setTimeout(() => {
      const tip = document.createElement("div");
      tip.className = "ios-tip";
      tip.innerHTML = '<span>Tap <b>Share</b>, then <b>Add to Home Screen</b>, so I keep my memories and wake up faster.</span><button type="button">Got it</button>';
      tip.querySelector("button").onclick = () => { tip.remove(); try { localStorage.setItem("nibble.iostip", "1"); } catch { /* ignore */ } };
      document.body.appendChild(tip);
    }, 20000);
  } catch { /* ignore */ }
})();

// small hidden helper for testing: ?demo&reset
if (params.has("reset")) forgetEverything();
memory = loadMemory();
updateRoom();
applyPet(pet.species);

// ---------- install as an app + offline ----------
let installEvent = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  $("install").hidden = false;
});
$("install").addEventListener("click", async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $("install").hidden = true;
});
window.addEventListener("appinstalled", () => { $("install").hidden = true; });

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Offline mode unavailable:", err));
}
// Ask the browser not to throw away the downloaded brain when disk space is low.
navigator.storage?.persist?.().catch(() => {});


// ---------- when something goes wrong: she stays calm and tells you ----------
let lastOops = 0;
function oops(why) {
  console.warn("[mochi] recovered from:", why);
  const now = Date.now();
  safe(() => { if (sending && sendingSince && now - sendingSince > 8000) { safe(() => brain?.cancel?.()); setSending(false); } });
  safe(() => hideThought());
  safe(() => creature.setPaused?.(false));
  if (now - lastOops < 20000) return; // one gentle note, not a flood
  lastOops = now;
  safe(() => { note("Oops, I tripped over something, but I'm okay! If I act odd, tap Try again or reload me."); });
}
window.addEventListener("error", (e) => { if (e.message && !/ResizeObserver|Script error/.test(e.message)) oops(e.message); });
window.addEventListener("unhandledrejection", (e) => { const r = String(e.reason?.message || e.reason || ""); if (!/AbortError|cancel/i.test(r)) oops(r); });
window.addEventListener("offline", () => safe(() => note("You're offline. I can still chat, but new downloads and PDF glasses need the internet.")));
window.addEventListener("online", () => safe(() => note("Back online! 🌐")));
// a reply that never finishes must not lock the box forever
setInterval(() => {
  if (sending && sendingSince && Date.now() - sendingSince > 150_000) {
    console.warn("[mochi] unlocking a stuck turn");
    safe(() => brain?.cancel?.());
    safe(() => hideThought());
    setSending(false);
    safe(() => note("That took too long, so I stopped. Want to try again?"));
    safe(() => showChips(["Try again", "Something else"], (c) => (c === "Try again" && retryText ? submit(retryText) : showStarters())));
  }
}, 10_000);
// the graphics card can drop the 3D picture (tab in the background, low memory): wait and bring her back
{
  const cv = document.querySelector("#creature canvas");
  if (cv) {
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); creature.setPaused?.(true); safe(() => note("My picture blinked out for a second. Hang on...")); });
    cv.addEventListener("webglcontextrestored", () => { creature.setPaused?.(false); safe(() => creature.resize?.()); });
  }
}
