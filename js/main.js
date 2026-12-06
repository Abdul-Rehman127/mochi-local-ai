import { createCreature } from "./creature.js";
import { createCreature3D } from "./creature3d.js";
import { sound } from "./sound.js";
import { loadMemory, saveMemory, ONBOARDING, forgetEverything } from "./memory.js";
import { loadPet, savePet, checkIn, tick, feed as feedPet, addStars, isHungry, moodWord, buy, equip, ITEMS } from "./pet.js";
import { extractText, chunkText, MAX_BYTES } from "./pdf.js";
import { MODELS, buildSystemPrompt, createLLMBrain, createDemoBrain, hasWebGPU } from "./brain.js";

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
let memory = loadMemory();
let brain = null;
let history = []; // { role: "user" | "assistant", content }
let busy = false;
const pet = loadPet();
let doc = null; // { name, notes: [] } once a PDF has been fed
let mode = "chat"; // or "homework"

// ---------- chat helpers ----------
function addMessage(who, text) {
  const el = document.createElement("div");
  el.className = `msg ${who}`;
  el.textContent = text;
  log.appendChild(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

// If a reply is a numbered list, show it as friendly step cards.
function renderReply(el, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const steps = lines.filter((l) => /^\d+[.)]\s+/.test(l));
  if (steps.length < 2) {
    el.className = "msg mochi";
    el.textContent = text;
    return;
  }
  const lead = lines.filter((l) => !/^\d+[.)]\s+/.test(l));
  el.className = "msg mochi cards";
  el.textContent = "";
  const first = lines.findIndex((l) => /^\d+[.)]\s+/.test(l));
  const intro = lines.slice(0, first).join(" ");
  const outro = lines.slice(first).filter((l) => !/^\d+[.)]\s+/.test(l)).join(" ");
  if (intro) { const d = document.createElement("div"); d.className = "lead"; d.textContent = intro; el.appendChild(d); }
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
  if (outro || lead.length) {
    const d = document.createElement("div");
    d.className = "lead";
    d.style.marginTop = "8px";
    d.textContent = outro;
    if (outro) el.appendChild(d);
  }
}

function setBusy(v) {
  busy = v;
  input.disabled = v;
  send.disabled = v;
  if (!v) input.focus();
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

const STARTERS = [
  "Cheer me up",
  "Homework help",
  "Tell me a silly fact",
  "Help me decide something",
];

// ---------- pet status ----------
function restMood() { return isHungry(pet) ? "hungry" : "idle"; }

function renderStatus() {
  const fill = $("hunger-fill");
  fill.style.width = `${Math.round(pet.hunger)}%`;
  fill.classList.toggle("low", isHungry(pet));
  $("mood-word").textContent = moodWord(pet);
  $("stars").textContent = `\u2605 ${pet.stars}`;
}

let lastSnack = 0;
$("snack").addEventListener("click", () => {
  const now = Date.now();
  if (now - lastSnack < 20_000) {
    addMessage("mochi", "Mmm, still chewing the last one! Give me a moment.");
    return;
  }
  lastSnack = now;
  feedPet(pet, 25);
  renderStatus();
  creature.setMood("eating");
  sound.poke();
  setTimeout(() => {
    creature.setMood(restMood());
    if (!busy) addMessage("mochi", pet.hunger >= 95 ? "I'm so full and happy now!" : "Nom! Thank you, that was tasty.");
  }, 1800);
});

function renderWardrobe() {
  $("wardrobe-stars").textContent = `You have \u2605 ${pet.stars}. Chat, feed PDFs and visit each day to earn more.`;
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
      row(`${it.name} (\u2605 ${it.cost})`, btn("Buy", !afford, () => {
        if (buy(pet, it.id)) { creature.setAccessory(it.id); sound.done(); creature.bounce(); renderStatus(); renderWardrobe(); }
      }), false);
    }
  }
}
$("wardrobe-btn").addEventListener("click", () => { renderWardrobe(); $("wardrobe").classList.remove("hidden"); });
$("wardrobe-close").addEventListener("click", () => $("wardrobe").classList.add("hidden"));

setInterval(() => { tick(pet, 1); renderStatus(); if (creature.mood === "idle" && isHungry(pet)) creature.setMood("hungry"); }, 60_000);

function showStarters() {
  showChips(STARTERS, (label) => submit(label));
}

// ---------- talking to the brain ----------
async function submit(text) {
  text = text.trim();
  if (!text || busy || !brain) return;
  chips.innerHTML = "";
  if (text === "Homework help") {
    mode = "homework";
    addMessage("me", text);
    addMessage("mochi", "Okay, let's do it together! What's the question or topic? I'll walk through it step by step.");
    return;
  }
  addMessage("me", text);
  history.push({ role: "user", content: text });
  history = history.slice(-12);

  setBusy(true);
  creature.setMood("thinking");
  sound.think();
  const bubble = addMessage("mochi", "...");

  try {
    const messages = [{ role: "system", content: buildSystemPrompt(memory, { doc, mode }) }, ...history];
    const full = await brain.reply(messages, (partial) => {
      bubble.textContent = partial;
      log.scrollTop = log.scrollHeight;
    });
    const finalText = full || "Hmm, my thoughts went fuzzy. Can you ask me again?";
    renderReply(bubble, finalText);
    history.push({ role: "assistant", content: finalText });
    mode = "chat"; // homework steps apply to one question at a time
    addStars(pet, 1);
    renderStatus();
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    setTimeout(() => creature.setMood(restMood()), 1400);
  } catch (err) {
    console.error(err);
    bubble.textContent = "Oh no, my brain tripped over something. Try again in a moment?";
    creature.setMood("curious");
  } finally {
    setBusy(false);
    if (history.length <= 2) showStarters();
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

// ---------- getting to know you ----------
function runOnboarding(step = 0) {
  if (step >= ONBOARDING.length) {
    saveMemory(memory);
    addMessage("mochi", `Yay, thank you ${memory.name}! You can ask me anything, or tap one of these.`);
    creature.setMood("happy");
    creature.bounce();
    sound.hello();
    setTimeout(() => creature.setMood(restMood()), 1400);
    showStarters();
    setBusy(false);
    return;
  }
  const q = ONBOARDING[step];
  addMessage("mochi", q.ask.replace("{name}", memory.name));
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
  if (visit && visit.hoursAway > 6 && isHungry(pet)) line = `${memory.name}, you're back! I missed you, and my tummy is rumbly. Could I have a snack?`;
  else if (visit && visit.streak > 1) line += ` That's ${visit.streak} days in a row!`;
  if (visit && visit.bonus) line += ` I saved you ${visit.bonus} bonus stars.`;
  addMessage("mochi", line);
  sound.hello();
  showStarters();
  setBusy(false);
}

function start() {
  loader.classList.add("hidden");
  const visit = checkIn(pet);
  creature.setAccessory(pet.equipped);
  renderStatus();
  if (isHungry(pet)) creature.setMood("hungry");
  if (memory.name) greetReturning(visit);
  else runOnboarding(0);
}

// ---------- feeding Mochi a PDF ----------
async function feed(file) {
  if (busy || !brain) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    addMessage("mochi", "I can only nibble PDFs for now. Do you have one?");
    return;
  }
  if (file.size > MAX_BYTES) {
    addMessage("mochi", "Oof, that one is too big for my tummy (25 MB max). Try a smaller one?");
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
    doc = { name: file.name, notes };
    $("feed-name").textContent = file.name;
    status.textContent = "Okay, I've got it. Putting it together...";
    const messages = [
      { role: "system", content: buildSystemPrompt(memory, { doc, mode: "homework" }) },
      { role: "user", content: `Give me the main points of this file as 3 to 5 short numbered points.` },
    ];
    const summary = await brain.reply(messages, null);
    let finalText = summary || notes.map((n, i) => `${i + 1}. ${n}`).join("\n");
    if (read < pages) finalText += `\nI only read the first ${read} of ${pages} pages.`;
    renderReply(status, finalText);
    history.push({ role: "assistant", content: finalText });
    feedPet(pet, 30);
    addStars(pet, 5);
    renderStatus();
    const follow = addMessage("mochi", "That was yummy! Ask me anything about it.");
    follow.scrollIntoView({ block: "end" });
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    setTimeout(() => creature.setMood(restMood()), 1400);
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

// ---------- wake-up screen ----------
const select = $("model-select");
for (const m of MODELS) {
  const o = document.createElement("option");
  o.value = m.id;
  o.textContent = m.label;
  select.appendChild(o);
}

function setLoaderText(t) { $("loader-note").textContent = t; }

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

$("mute").addEventListener("click", () => {
  sound.setEnabled(!sound.enabled);
  $("mute").textContent = `sound: ${sound.enabled ? "on" : "off"}`;
});

// small hidden helper for testing: ?demo&reset
if (params.has("reset")) forgetEverything();
memory = loadMemory();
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
