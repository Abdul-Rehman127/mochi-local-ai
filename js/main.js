import { createCreature } from "./creature.js";
import { sound } from "./sound.js";
import { loadMemory, saveMemory, ONBOARDING, forgetEverything } from "./memory.js";
import { MODELS, buildSystemPrompt, createLLMBrain, createDemoBrain, hasWebGPU } from "./brain.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.has("demo");

const log = $("log");
const input = $("input");
const send = $("send");
const chips = $("chips");
const loader = $("loader");

const creature = createCreature($("creature"), { onPoke: () => sound.poke() });
let memory = loadMemory();
let brain = null;
let history = []; // { role: "user" | "assistant", content }
let busy = false;

// ---------- chat helpers ----------
function addMessage(who, text) {
  const el = document.createElement("div");
  el.className = `msg ${who}`;
  el.textContent = text;
  log.appendChild(el);
  log.scrollTop = log.scrollHeight;
  return el;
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
  "Explain something simply",
  "Tell me a silly fact",
  "Help me decide something",
];

function showStarters() {
  showChips(STARTERS, (label) => submit(label));
}

// ---------- talking to the brain ----------
async function submit(text) {
  text = text.trim();
  if (!text || busy || !brain) return;
  chips.innerHTML = "";
  addMessage("me", text);
  history.push({ role: "user", content: text });
  history = history.slice(-12);

  setBusy(true);
  creature.setMood("thinking");
  sound.think();
  const bubble = addMessage("mochi", "...");

  try {
    const messages = [{ role: "system", content: buildSystemPrompt(memory) }, ...history];
    const full = await brain.reply(messages, (partial) => {
      bubble.textContent = partial;
      log.scrollTop = log.scrollHeight;
    });
    bubble.textContent = full || "Hmm, my thoughts went fuzzy. Can you ask me again?";
    history.push({ role: "assistant", content: bubble.textContent });
    creature.setMood("happy");
    creature.bounce();
    sound.done();
    setTimeout(() => creature.setMood("idle"), 1400);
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
    setTimeout(() => creature.setMood("idle"), 1400);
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

function greetReturning() {
  addMessage("mochi", `Welcome back, ${memory.name}! What shall we do today?`);
  sound.hello();
  showStarters();
  setBusy(false);
}

function start() {
  loader.classList.add("hidden");
  if (memory.name) greetReturning();
  else runOnboarding(0);
}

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
