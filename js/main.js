import { createCreature } from "./creature.js";
import { createCreature3D } from "./creature3d.js";
import { sound } from "./sound.js";
import { voice } from "./voice.js";
import { loadMemory, saveMemory, ONBOARDING, forgetEverything } from "./memory.js";
import { loadPet, checkIn, tick, feed as feedPet, addStars, isHungry, moodWord, buy, equip, ITEMS } from "./pet.js";
import { extractText, chunkText, MAX_BYTES } from "./pdf.js";
import { MODELS, buildSystemPrompt, createLLMBrain, createDemoBrain, hasWebGPU, recommendModel, previousLoadCrashed } from "./brain.js";
import { needsCare, CARE_MESSAGE } from "./safety.js";
import { RIDDLES, RPS, rpsResult, WORDS, scoreGuess, todaysWonder, FEELINGS, saveFeeling, recentDays, lowStreak, dailyDone, markDaily } from "./games.js";
import { loadStudio, saveStudio, design, keepCharacter, keepFood } from "./studio.js";
import { sanitizeCharacter, sanitizeFood } from "./spec.js";
import { FOODS } from "./presets.js";
import { updateRoom, isBedtime } from "./room.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.has("demo");

const log = $("log");
const input = $("input");
const send = $("send");
const chips = $("chips");
const loader = $("loader");

const poke = { onPoke: () => sound.poke() };
const creature = (!params.has("flat") && createCreature3D($("creature"), poke)) || createCreature($("creature"), poke);
if (params.has("debug")) window.__mochi = creature;

let memory = loadMemory();
const pet = loadPet();
const studio = loadStudio();
let brain = null;
let history = []; // { role: "user" | "assistant", content }
let busy = false;
let doc = null; // { name, notes, pieces } once a PDF has been fed
let mode = "chat"; // chat | homework | teach | wonder
let modeExtra = "";
let game = null; // { handle(text) } while a text game is running
let teachStars = 0;

const petName = () => creature.name || "Mochi";

// ---------- chat helpers ----------
function addMessage(who, text) {
  const el = document.createElement("div");
  el.className = `msg ${who}`;
  el.textContent = text;
  log.appendChild(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

// Mochi says something (and speaks it if voice is on)
function say(text, { speak = true } = {}) {
  const el = addMessage("mochi", text);
  if (speak) speakOut(text);
  return el;
}

function speakOut(text) {
  if (!voice.enabled || !voice.supportsSpeech) return;
  voice.speak(text, { onStart: () => creature.setTalking(true), onEnd: () => creature.setTalking(false) });
}

// If a reply is a numbered list, show it as friendly step cards.
function renderReply(el, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const isStep = (l) => /^\d+[.)]\s+/.test(l);
  const steps = lines.filter(isStep);
  if (steps.length < 2) {
    el.className = "msg mochi";
    el.textContent = text;
    return;
  }
  el.className = "msg mochi cards";
  el.textContent = "";
  const first = lines.findIndex(isStep);
  const intro = lines.slice(0, first).join(" ");
  const outro = lines.slice(first).filter((l) => !isStep(l)).join(" ");
  const lead = (t, mt) => {
    const d = document.createElement("div");
    d.className = "lead";
    d.textContent = t;
    if (mt) d.style.marginTop = mt;
    el.appendChild(d);
  };
  if (intro) lead(intro);
  const wrap = document.createElement("div");
  wrap.className = "steps";
  steps.forEach((l, i) => {
    const row = document.createElement("div");
    row.className = "step";
    const n = document.createElement("div");
    n.className = "n";
    n.textContent = String(i + 1);
    const t = document.createElement("div");
    t.textContent = l.replace(/^\d+[.)]\s+/, "");
    row.append(n, t);
    wrap.appendChild(row);
  });
  el.appendChild(wrap);
  if (outro) lead(outro, "8px");
}

function setBusy(v) {
  busy = v;
  input.disabled = v;
  send.disabled = v;
  if (!v && !matchMedia("(pointer: coarse)").matches) input.focus();
}

function showChips(options, onPick) {
  chips.innerHTML = "";
  for (const label of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = label;
    b.addEventListener("click", () => {
      chips.innerHTML = "";
      onPick(label);
    });
    chips.appendChild(b);
  }
}

const STARTERS = ["Cheer me up", "Homework help", "Teach Mochi", "Today's wonder", "Play a game", "How am I feeling?"];
function showStarters() { showChips(STARTERS, (label) => submit(label)); }

// ---------- pet status ----------
function restMood() { return isHungry(pet) ? "hungry" : "idle"; }
function settle(ms = 1400) { setTimeout(() => creature.setMood(restMood()), ms); }

function renderStatus() {
  const fill = $("hunger-fill");
  fill.style.width = `${Math.round(pet.hunger)}%`;
  fill.classList.toggle("low", isHungry(pet));
  $("mood-word").textContent = moodWord(pet);
  $("stars").textContent = `★ ${pet.stars}`;
}

function currentFood() {
  const f = studio.foods[studio.food];
  try { return sanitizeFood(f ?? FOODS.cookie); } catch { return sanitizeFood(FOODS.cookie); }
}

async function giveFood(spec) {
  feedPet(pet, spec.hunger);
  renderStatus();
  sound.poke();
  await creature.feedFood(spec);
  creature.setMood(restMood());
  if (!busy) say(pet.hunger >= 95 ? "I'm so full and happy now!" : `Nom! That ${spec.name.toLowerCase()} was tasty.`);
}

let lastSnack = 0;
$("snack").addEventListener("click", () => {
  const now = Date.now();
  if (now - lastSnack < 20_000) { say("Mmm, still chewing the last one! Give me a moment.", { speak: false }); return; }
  lastSnack = now;
  giveFood(currentFood());
});

function renderWardrobe() {
  $("wardrobe-stars").textContent = `You have ★ ${pet.stars}. Chat, play, feed PDFs and visit each day to earn more.`;
  const box = $("items");
  box.innerHTML = "";
  const row = (name, right, on) => {
    const d = document.createElement("div");
    d.className = "item" + (on ? " on" : "");
    const n = document.createElement("span");
    n.textContent = name;
    d.append(n, right);
    box.appendChild(d);
  };
  const btn = (label, disabled, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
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
      row(`${it.name} (★ ${it.cost})`, btn("Buy", !afford, () => {
        if (buy(pet, it.id)) { creature.setAccessory(it.id); sound.done(); creature.bounce(); renderStatus(); renderWardrobe(); }
      }), false);
    }
  }
}
$("wardrobe-btn").addEventListener("click", () => { renderWardrobe(); $("wardrobe").classList.remove("hidden"); });
$("wardrobe-close").addEventListener("click", () => $("wardrobe").classList.add("hidden"));

setInterval(() => {
  tick(pet, 1);
  renderStatus();
  updateRoom();
  if (creature.mood === "idle" && isHungry(pet)) creature.setMood("hungry");
}, 60_000);

// ---------- games and activities (all local) ----------
function award(n, why) {
  addStars(pet, n);
  renderStatus();
  if (why) say(`${why} (+${n} ★)`, { speak: false });
}

function endGame(line) {
  game = null;
  if (line) say(line);
  showStarters();
  setBusy(false);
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
    else if (res === "lose") { creature.setMood("happy"); creature.bounce(); say(`I picked ${mine}. I win, hehe!`); }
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
  say("What shall we play?");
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
      say("It has been a few tough days in a row. I'm just a small AI, so please think about telling someone you trust how you've been feeling.");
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
  setBusy(false);
}

function startTeach() {
  mode = "teach";
  teachStars = 0;
  say("Ooh, I'd love to learn! Teach me anything, big or small. What's the first thing?");
  showChips(["Done teaching"], () => { mode = "chat"; say("Thank you, teacher! I learned a lot."); showStarters(); });
}

function startHomework() {
  mode = "homework";
  say("Okay, let's do it together! What's the question or topic? I'll walk through it step by step.");
}

// ---------- talking to the brain ----------
async function submit(text) {
  text = text.trim();
  if (!text || busy || !brain) return;

  // a fixed, kind message comes first, before any game, mode or model
  if (needsCare(text)) {
    addMessage("me", text);
    creature.setMood("curious");
    say(CARE_MESSAGE);
    settle(3000);
    return;
  }

  if (game) { addMessage("me", text); game.handle(text); return; }
  chips.innerHTML = "";

  // starter chips
  const special = {
    "Homework help": startHomework,
    "Teach Mochi": startTeach,
    "Today's wonder": startWonder,
    "Play a game": startGames,
    "How am I feeling?": startCheckin,
  }[text];
  if (special) { addMessage("me", text); special(); return; }

  addMessage("me", text);
  history.push({ role: "user", content: text });
  history = history.slice(-8);

  setBusy(true);
  creature.setMood("thinking");
  sound.think();
  const bubble = addMessage("mochi", "...");

  try {
    const sys = buildSystemPrompt(memory, { doc, mode, name: petName(), extra: modeExtra });
    const full = await brain.reply([{ role: "system", content: sys }, ...history], (partial) => {
      bubble.textContent = partial;
      log.scrollTop = log.scrollHeight;
    });
    const finalText = full || "Hmm, my thoughts went fuzzy. Can you ask me again?";
    renderReply(bubble, finalText);
    history.push({ role: "assistant", content: finalText });
    speakOut(finalText);
    addStars(pet, 1);

    if (mode === "wonder") {
      if (!dailyDone("wonder")) { markDaily("wonder"); addStars(pet, 2); say("(+2 ★ for today's wonder)", { speak: false }); }
      mode = "chat";
    } else if (mode === "homework") {
      mode = "chat";
    } else if (mode === "teach" && teachStars < 6) {
      teachStars += 2;
      addStars(pet, 2);
    }
    renderStatus();
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    settle();
  } catch (err) {
    console.error(err);
    bubble.textContent = "Oh no, my brain tripped over something. Try again in a moment?";
    creature.setMood("curious");
  } finally {
    setBusy(false);
    if (mode === "teach") showChips(["Done teaching"], () => { mode = "chat"; say("Thank you, teacher! I learned a lot."); showStarters(); });
    else if (history.length <= 2) showStarters();
  }
}

let onboardingHandler = null;

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = input.value;
  input.value = "";
  if (onboardingHandler) {
    const h = onboardingHandler;
    onboardingHandler = null;
    h(t);
  } else {
    submit(t);
  }
});

// ---------- voice ----------
if (voice.supportsSpeech) {
  $("voice-btn").hidden = false;
  $("voice-btn").addEventListener("click", () => {
    voice.enabled = !voice.enabled;
    $("voice-btn").textContent = `voice: ${voice.enabled ? "on" : "off"}`;
    if (voice.enabled) say("Hi! Can you hear me?");
    else { voice.stop(); creature.setTalking(false); }
  });
}
if (voice.supportsListening) {
  $("mic-btn").hidden = false;
  let rec = null;
  $("mic-btn").addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    if (busy || !brain) return;
    $("mic-btn").classList.add("on");
    rec = voice.listen({
      onText: (t) => { input.value = ""; if (onboardingHandler) { const h = onboardingHandler; onboardingHandler = null; h(t); } else submit(t); },
      onError: (m) => say(m, { speak: false }),
      onEnd: () => { rec = null; $("mic-btn").classList.remove("on"); },
    });
  });
}

// ---------- getting to know you ----------
function runOnboarding(step = 0) {
  if (step >= ONBOARDING.length) {
    saveMemory(memory);
    say(`Yay, thank you ${memory.name}! You can ask me anything, or tap one of these.`);
    creature.setMood("happy");
    creature.bounce();
    sound.hello();
    settle();
    showStarters();
    setBusy(false);
    return;
  }
  const q = ONBOARDING[step];
  say(q.ask.replace("{name}", memory.name));
  const answer = (value) => {
    memory[q.key] = value.trim();
    addMessage("me", value.trim());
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
  let line = `Welcome back, ${memory.name}! What shall we do today?`;
  if (visit && visit.hoursAway > 6 && isHungry(pet)) line = `${memory.name}, you're back! my tummy is a little rumbly. Could I have a snack?`;
  else if (visit && visit.streak > 1) line += ` That's ${visit.streak} days in a row!`;
  if (visit && visit.bonus) line += ` I saved you ${visit.bonus} bonus stars.`;
  if (isBedtime()) line = `*yawn* It's pretty late, ${memory.name}. I'm a little sleepy, but I'm happy you're here.`;
  say(line);
  sound.hello();
  showStarters();
  setBusy(false);
}

function start() {
  loader.classList.add("hidden");
  const visit = checkIn(pet);
  updateRoom();
  creature.setAccessory(pet.equipped);
  const saved = studio.characters[studio.active];
  if (saved) { try { creature.setCharacter(sanitizeCharacter(saved)); } catch { /* ignore bad saved data */ } }
  renderStatus();
  renderStudioLists();
  if (isHungry(pet)) creature.setMood("hungry");
  else if (isBedtime() && memory.name) creature.setMood("sleepy");
  if (memory.name) greetReturning(visit);
  else runOnboarding(0);
}

// ---------- feeding Mochi a PDF ----------
async function feed(file) {
  if (busy || !brain) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    say("I can only nibble PDFs for now. Do you have one?", { speak: false });
    return;
  }
  if (file.size > MAX_BYTES) {
    say("Oof, that one is too big for my tummy (25 MB max). Try a smaller one?", { speak: false });
    return;
  }
  chips.innerHTML = "";
  setBusy(true);
  creature.setMood("eating");
  sound.poke();
  addMessage("me", `Here you go: ${file.name}`);
  const status = addMessage("mochi", "Nom nom... let me read this.");
  try {
    const { text, pages, read } = await extractText(file);
    if (text.length < 80) {
      status.textContent = "Hmm, I can't find any words in this PDF. It might be a scan or pictures. Could you try another one?";
      creature.setMood("curious");
      return;
    }
    const chunks = chunkText(text).slice(0, 8);
    const notes = [];
    creature.setMood("thinking");
    for (let i = 0; i < chunks.length; i++) {
      status.textContent = `Reading part ${i + 1} of ${chunks.length}...`;
      const one = await brain.reply(
        [
          { role: "system", content: "You make short notes. Write ONE plain sentence that captures the main point of the text. No intro." },
          { role: "user", content: chunks[i] },
        ],
        null,
      );
      if (one) notes.push(one.replace(/\s+/g, " "));
    }
    // pieces for "read it to me": short groups of sentences from the real text
    const pieces = (text.match(/[^.!?]+[.!?]+/g) || [text]).reduce((acc, s) => {
      const last = acc[acc.length - 1];
      if (last && last.length + s.length < 240) acc[acc.length - 1] = last + s;
      else acc.push(s.trim());
      return acc;
    }, []).slice(0, 80);
    doc = { name: file.name, notes, pieces };
    $("feed-name").textContent = file.name;
    $("read-btn").hidden = !voice.supportsSpeech;
    status.textContent = "Okay, I've got it. Putting it together...";
    const messages = [
      { role: "system", content: buildSystemPrompt(memory, { doc, mode: "homework", name: petName() }) },
      { role: "user", content: "Give me the main points of this file as 3 to 5 short numbered points." },
    ];
    const summary = await brain.reply(messages, null);
    let finalText = summary || notes.map((n, i) => `${i + 1}. ${n}`).join("\n");
    if (read < pages) finalText += `\nI only read the first ${read} of ${pages} pages.`;
    renderReply(status, finalText);
    history.push({ role: "assistant", content: finalText });
    feedPet(pet, 30);
    addStars(pet, 5);
    renderStatus();
    const follow = say("That was yummy! Ask me anything about it, or tap Read it to me.");
    follow.scrollIntoView({ block: "end" });
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    settle();
  } catch (err) {
    console.error(err);
    status.textContent = "Oh no, I couldn't read that one. Want to try another PDF?";
    creature.setMood("curious");
  } finally {
    setBusy(false);
  }
}

$("feed-btn").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (f) feed(f);
});
window.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragging"); });
window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("dragging"); });
window.addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  const f = e.dataTransfer?.files?.[0];
  if (f) feed(f);
});

// read the PDF aloud, piece by piece
let stopReading = null;
$("read-btn").addEventListener("click", () => {
  if (stopReading) { stopReading(); return; }
  if (!doc?.pieces?.length) return;
  $("read-btn").textContent = "Stop reading";
  stopReading = voice.readAll(doc.pieces, {
    onStart: () => creature.setTalking(true),
    onEnd: () => { creature.setTalking(false); stopReading = null; $("read-btn").textContent = "Read it to me"; },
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
  // white sticker border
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
  const el = addMessage("mochi", "");
  const img = document.createElement("img");
  img.src = url;
  img.alt = `Sticker of ${petName()}`;
  const a = document.createElement("a");
  a.href = url;
  a.download = `${petName().toLowerCase().replace(/\s+/g, "-")}-sticker.png`;
  a.textContent = "Save picture";
  el.append(img, a);
  log.scrollTop = log.scrollHeight;
  sound.done();
});

// ---------- Studio: design new friends and treats with the AI ----------
function renderStudioLists() {
  const fill = (el, items, activeIdx, pick) => {
    el.innerHTML = "";
    const mk = (label, on, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (on ? " on" : "");
      b.textContent = label;
      b.addEventListener("click", fn);
      el.appendChild(b);
    };
    if (el.id === "studio-chars") mk("Mochi", activeIdx < 0, () => pick(-1));
    items.forEach((it, i) => mk(it.name, i === activeIdx, () => pick(i)));
  };
  fill($("studio-chars"), studio.characters, studio.active, (i) => {
    studio.active = i;
    saveStudio(studio);
    creature.setCharacter(i < 0 ? null : sanitizeCharacter(studio.characters[i]));
    creature.bounce();
    renderStudioLists();
  });
  fill($("studio-foods"), studio.foods, studio.food, (i) => { studio.food = i; saveStudio(studio); renderStudioLists(); });
}

function studioStatus(t) { $("studio-status").textContent = t; }

async function runDesign(kind, change) {
  const request = $("studio-input").value.trim();
  if (!request) { studioStatus("Tell me what to make first."); return; }
  if (!brain) return;
  if (busy) { studioStatus("One moment, I'm still busy."); return; }
  const currentSpec = change && studio.active >= 0 ? studio.characters[studio.active] : null;
  setBusy(true);
  studioStatus(kind === "food" ? "Cooking something up..." : "Sketching with my little brain...");
  creature.setMood("thinking");
  try {
    const { spec, source, note } = await design(brain, kind, request, currentSpec);
    if (kind === "food") {
      keepFood(studio, spec);
      renderStudioLists();
      studioStatus(note || `New treat: ${spec.name}!`);
      await giveFood(spec);
    } else {
      creature.setCharacter(spec);
      keepCharacter(studio, spec);
      renderStudioLists();
      creature.setMood("happy");
      creature.bounce();
      sound.hello();
      settle();
      studioStatus(note || `Meet ${spec.name}!`);
      if (source === "ai") say(`I made a new friend: ${spec.name}! You can tweak it with "Change this one".`, { speak: false });
    }
  } catch (err) {
    console.error(err);
    creature.setMood("curious");
    studioStatus("Hmm, I couldn't draw that one. Try describing it a bit differently.");
  } finally {
    setBusy(false);
  }
}
$("studio-btn").addEventListener("click", () => { $("studio").classList.remove("hidden"); renderStudioLists(); });
$("studio-close").addEventListener("click", () => $("studio").classList.add("hidden"));
$("studio-new").addEventListener("click", () => runDesign("character", false));
$("studio-change").addEventListener("click", () => {
  if (studio.active < 0) { studioStatus("Mochi itself can't be changed. Design a friend first, then change it."); return; }
  runDesign("character", true);
});
$("studio-food").addEventListener("click", () => runDesign("food", false));

// ---------- wake-up screen ----------
const select = $("model-select");
for (const m of MODELS) {
  const o = document.createElement("option");
  o.value = m.id;
  o.textContent = m.label;
  select.appendChild(o);
}

function setLoaderText(t) { $("loader-note").textContent = t; }

// pick a sensible brain for this device before the person presses Wake up
if (!DEMO && hasWebGPU()) {
  recommendModel().then(({ id, why }) => {
    let pick = id;
    const crashed = previousLoadCrashed();
    if (crashed) {
      // last load never finished: step down one size
      const order = MODELS.map((m) => m.id);
      const i = order.indexOf(crashed);
      pick = order[Math.min(order.length - 1, Math.max(i + 1, order.indexOf(id)))];
      setLoaderText("Last time Mochi's page restarted while waking up, so I picked a smaller brain this time.");
    } else {
      setLoaderText(`Picked for your device (${why}). You can change it above.`);
    }
    select.value = pick;
  });
}

$("wake").addEventListener("click", async () => {
  sound.poke(); // unlocks audio on first click
  const wake = $("wake");
  wake.disabled = true;

  if (DEMO) {
    brain = createDemoBrain();
    start();
    return;
  }

  if (!hasWebGPU()) {
    setLoaderText("This browser can't run Mochi's brain yet. Please open Mochi in a recent Chrome or Edge on a computer.");
    wake.disabled = false;
    return;
  }

  $("bar").hidden = false;
  $("loader-title").textContent = "Mochi is waking up...";
  try {
    brain = await createLLMBrain(select.value, (p, text) => {
      $("bar-fill").style.width = `${Math.round(p * 100)}%`;
      setLoaderText(text);
    });
    start();
  } catch (err) {
    console.error(err);
    $("loader-title").textContent = "Wake Mochi up";
    setLoaderText("Mochi couldn't wake up. Your browser or graphics card may not support it. Try Mochi Lite, or Chrome/Edge.");
    $("bar").hidden = true;
    wake.disabled = false;
  }
});

let calm = false;
try { calm = localStorage.getItem("mochi.calm") === "1"; } catch { /* ignore */ }
function applyCalm() {
  document.body.classList.toggle("calm", calm);
  creature.setCalm(calm);
  $("calm-btn").textContent = `calm: ${calm ? "on" : "off"}`;
}
$("calm-btn").addEventListener("click", () => {
  calm = !calm;
  try { localStorage.setItem("mochi.calm", calm ? "1" : "0"); } catch { /* ignore */ }
  applyCalm();
});
applyCalm();

$("mute").addEventListener("click", () => {
  sound.setEnabled(!sound.enabled);
  $("mute").textContent = `sound: ${sound.enabled ? "on" : "off"}`;
});

// small hidden helper for testing: ?demo&reset
if (params.has("reset")) forgetEverything();
memory = loadMemory();
updateRoom();
if (DEMO) $("loader-text").textContent = "Demo mode: no model is downloaded, Mochi just uses a tiny script.";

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
