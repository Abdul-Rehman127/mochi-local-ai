// The wake-up screen: choosing a brain size, and a friendly loading screen that hides the technical details.

import { MODELS, recommendModel, previousLoadCrashed, hasWebGPU, tinyModel } from "./brain.js";

const $ = (id) => document.getElementById(id);

const PHRASES = [
  [0, "Opening one sleepy eye..."],
  [6, "Stretching my little arms..."],
  [16, "Brushing my teeth..."],
  [28, "Fluffing up my pillow..."],
  [40, "Tidying up the house..."],
  [52, "Watering the plants..."],
  [64, "Humming a little tune..."],
  [76, "Putting on my favorite bow..."],
  [88, "Almost ready, just a sec!"],
  [97, "Ta-da!"],
];

let ids = { cozy: MODELS[1].id, clever: MODELS[0].id };

export function chosenModel() {
  const v = document.querySelector('input[name="brain"]:checked')?.value || "cozy";
  return ids[v];
}

export async function setupTiles(demo) {
  const cozy = document.querySelector('input[name="brain"][value="cozy"]');
  const clever = document.querySelector('input[name="brain"][value="clever"]');
  const badges = document.querySelectorAll(".tile .badge");
  const note = $("loader-note");
  if (demo) { note.textContent = "Demo mode: no model is downloaded, Mochi just follows a tiny script."; return; }
  if (!hasWebGPU()) return;
  const { id } = await recommendModel();
  let pick = id === MODELS[0].id ? "clever" : "cozy";
  if (id === MODELS[4].id) {
    ids.cozy = MODELS[4].id;
    clever.disabled = true;
    note.textContent = "Your phone's graphics chip is older, so I picked my tiniest brain.";
  } else if (id === MODELS[2].id) {
    ids.cozy = MODELS[2].id;
    clever.disabled = true;
    note.textContent = "Clever needs a newer graphics chip, so Cozy it is.";
  }
  const crashed = previousLoadCrashed();
  if (crashed) {
    if (crashed === MODELS[0].id) pick = "cozy";
    if (crashed === MODELS[1].id || crashed === MODELS[2].id) ids.cozy = await tinyModel();
    note.textContent = "Last time I fell asleep while waking up, so I picked the lighter one today.";
  }
  (pick === "clever" ? clever : cozy).checked = true;
  badges[pick === "clever" ? 1 : 0].hidden = false;
}

let phraseTimer = null;
let phraseIdx = 0;
let started = 0;
let lastPct = 0;

export function showLoading() {
  $("step-hello").hidden = true;
  $("step-load").hidden = false;
  started = performance.now();
  phraseIdx = 0;
  setPhrase(0);
  clearInterval(phraseTimer);
  phraseTimer = setInterval(() => {
    const byProgress = PHRASES.filter(([t]) => t <= lastPct).length;
    const byTime = Math.min(5, Math.floor((performance.now() - started) / 4000) + 1);
    const allowed = Math.max(byProgress, byTime);
    if (phraseIdx < allowed - 1) setPhrase(phraseIdx + 1);
  }, 2600);
}

function setPhrase(i) {
  phraseIdx = i;
  const el = $("phrase");
  el.classList.add("fade");
  setTimeout(() => { el.textContent = PHRASES[i][1]; el.classList.remove("fade"); }, 180);
}

export function progress(p, rawText) {
  const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
  lastPct = pct;
  $("pct").textContent = String(pct);
  $("bar-fill").style.width = `${pct}%`;
  if (rawText) $("detail").textContent = rawText;
}

export function stopLoading() { clearInterval(phraseTimer); }

export function showError(message) {
  stopLoading();
  $("step-load").hidden = true;
  $("step-hello").hidden = false;
  $("wake").disabled = false;
  $("loader-note").textContent = message;
}
