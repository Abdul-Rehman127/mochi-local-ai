// Voice: reading aloud with the browser's built-in speech (runs on your device) and listening.
// Note: in Chrome, listening (speech recognition) sends the audio to a cloud service, so it only
// runs while you hold the Talk button on, never in the background.

const synth = typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

let chosen = null;
let chosenName = "";
let pitchBase = 1.35;
let petTune = 1; // each friend sounds a little different
function pickVoice() {
  if (!synth) return null;
  const voices = synth.getVoices().filter((v) => /^en/i.test(v.lang));
  if (chosenName) { const v = voices.find((x) => x.name === chosenName); if (v) return v; }
  // the "natural" neural voices in Edge and Chrome sound much nicer than the old robotic ones
  const prefer = [/natural/i, /online/i, /google us english/i, /google uk english female/i, /samantha/i, /ava/i, /allison/i, /karen/i, /moira/i, /zira/i, /female/i];
  for (const re of prefer) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return v;
  }
  return voices[0] || null;
}
if (synth) synth.onvoiceschanged = () => { chosen = pickVoice(); };

import { stripEmoji } from "./emoji.js";
import { synthesize } from "./natural.js";
import { createLipsync } from "./lipsync.js";
let lips = createLipsync();
let lineId = 0, epoch = 0, lastCancel = 0;
let liveUtterance = null;   // Chrome drops the events of an utterance that gets garbage collected
let player = null;          // one reusable <audio>: unlocked once on iOS, and it ignores the silent switch
const getPlayer = () => {
  if (!player) { player = new Audio(); player.preload = "auto"; player.preservesPitch = player.webkitPreservesPitch = player.mozPreservesPitch = false; }
  return player;
};
const natRatio = () => Math.min(1.34, (1 + Math.max(0, pitchBase - 1) * 0.6) * (0.55 + 0.45 * petTune)); // slider 1.35 gives 1.21 (about +3.3 semitones)

const clean = (text) => stripEmoji(text).replace(/[*_#`>~]/g, "").replace(/\s+/g, " ").trim();
function chunks(s) {
  s = s.replace(/\.{3,}/g, ",").replace(/&/g, " and ").replace(/!{2,}/g, "!").replace(/^\s*\d+[.)]\s+/gm, "");
  const out = [];
  while (s.trim().length > 90) {
    const head = s.slice(0, 200);
    let cut = -1;
    for (const re of [/[,;:]\s/g, /\s(and|but|so|because)\s/g]) { for (const m of head.matchAll(re)) if (m.index >= 40) cut = m.index + 1; if (cut > 0) break; }
    if (cut < 0) cut = head.lastIndexOf(" ") > 20 ? head.lastIndexOf(" ") : 200;
    out.push(s.slice(0, cut)); s = s.slice(cut);
  }
  if (s.trim()) out.push(s);
  return out;
}
const rnd = (a, b) => a + Math.random() * (b - a);

// Everything Mochi says out loud goes through one line, so she never talks over herself.
// Each sentence gets its own tone (questions go up, excited ones are quicker) and a small pause after it.
const queue = [];
let playing = false;
let gen = 0;

const browserPitch = () => Math.min(2, (/natural|online|neural|google/i.test(chosen?.name || "") ? 1 + (pitchBase - 1) * 0.35 : pitchBase) * petTune);
function pump() {
  if (playing || !queue.length || !synth) return;
  const item = queue.shift();
  const text = clean(item.text);
  if (!text) { item.onDone?.(); pump(); return; }
  playing = true;
  current = item;
  const myGen = gen, id = ++lineId;
  let over = false, dog = 0;
  const done = () => {               // every path may call this; only the first call counts
    if (over) return;
    over = true;
    clearTimeout(dog);
    lips.end(id);
    if (myGen !== gen) return;
    playing = false;
    current = null;
    item.onDone?.();
    if (!queue.length) voice.speaking = false;
    setTimeout(pump, /[.!?]$/.test(text) ? rnd(220, 380) : rnd(90, 160));
  };
  const begin = (how) => {
    if (over || myGen !== gen) return;
    voice.speaking = true;
    lips.start(id, { text, ...how });
    if (!item.started) { item.started = true; item.onStart?.(); }
  };

  const viaBrowser = () => {
    if (over || myGen !== gen) return;
    const u = new SpeechSynthesisUtterance(text);
    liveUtterance = u;
    chosen = chosen || pickVoice();
    if (chosen) u.voice = chosen;
    const q = /\?\s*$/.test(text), ex = /!\s*$/.test(text);
    u.pitch = Math.min(2, item.pitch ?? (browserPitch() + (q ? rnd(0.1, 0.18) : ex ? rnd(0.06, 0.14) : rnd(-0.06, 0.04))));
    u.rate = item.rate ?? (ex ? rnd(1.08, 1.14) : q ? rnd(0.98, 1.04) : rnd(0.96, 1.04));
    u.onstart = () => begin({ rate: u.rate });
    u.onboundary = (e) => { if (!e.name || e.name === "word") lips.boundary(id, e.charIndex); };
    u.onend = u.onerror = done;
    const go = () => {
      if (over || myGen !== gen) return;
      if (synth.paused) synth.resume();
      synth.speak(u);
      // some engines never send onstart: if the engine is talking anyway, start the mouth ourselves
      setTimeout(() => { if (!item.started && synth.speaking) begin({ rate: u.rate }); }, 350);
      // and some never send onend: never let one line hang the queue
      dog = setTimeout(() => { if (over || myGen !== gen) return; lastCancel = performance.now(); try { synth.cancel(); } catch { /* ignore */ } done(); }, 3000 + (text.length * 100) / u.rate);
    };
    const wait = 150 - (performance.now() - lastCancel); // Chrome can drop a line spoken right after cancel()
    if (wait > 0) setTimeout(go, wait); else go();
  };

  if (!voice.natural) { viaBrowser(); return; }
  // the voice is never switched off for good. After a few misses in a row it rests for a moment, then tries again.
  if (performance.now() < natRest) { viaBrowser(); return; }
  const ratio = natRatio();
  // every queued line is already being made (see say), so the next one is usually ready before this one ends.
  // If a line takes too long (the graphics chip is busy thinking), that one line uses the built-in voice instead of leaving a long silence.
  const made = item.pre || synthesize(text, { speed: 1.05 / ratio, skip: () => myGen !== gen });
  made.catch(() => {});
  let lateTimer;
  const late = new Promise((r) => { lateTimer = setTimeout(() => r("late"), 3500); });
  Promise.race([made, late]).then((blob) => {
    clearTimeout(lateTimer);
    if (over || myGen !== gen) return;
    if (blob === "late") { console.info("[mochi] voice line was slow, built-in voice for this one"); viaBrowser(); return; }
    natFails = 0;
    const a = getPlayer();
    const url = URL.createObjectURL(blob);
    const cleanup = () => { a.onplaying = a.onpause = a.onended = a.onerror = null; URL.revokeObjectURL(url); };
    const finish = () => { cleanup(); done(); };
    a.onplaying = () => {
      begin({ audio: a });
      clearTimeout(dog);
      const secs = Number.isFinite(a.duration) ? a.duration / ratio : 30;
      dog = setTimeout(() => { if (!over && myGen === gen) finish(); }, secs * 1000 + 3000);
    };
    a.onpause = () => { if (!a.ended) lips.end(id); };   // system pause or stop(): mouth closes
    a.onended = a.onerror = finish;
    naturalCleanup = () => { clearTimeout(dog); cleanup(); };
    dog = setTimeout(() => { if (!over && myGen === gen) finish(); }, 12000 + text.length * 120); // never hang before playback starts
    a.src = url;
    a.defaultPlaybackRate = a.playbackRate = ratio;      // must be set after src: loading resets playbackRate
    a.play().catch((err) => {
      if (over || myGen !== gen) return;
      cleanup();
      console.warn("[mochi] audio blocked, using the built-in voice for this line", err);
      viaBrowser();
    });
    currentAudio = a;
  }).catch((err) => {
    if (over || myGen !== gen) return;
    console.warn("[mochi] natural voice missed a line, using the built-in voice for just this one", err);
    if (++natFails >= 3) { natFails = 0; natRest = performance.now() + 20000; }
    viaBrowser();
  });
}
let natFails = 0, natRest = 0;
let currentAudio = null;
let current = null;
let naturalCleanup = null;

export const voice = {
  supportsSpeech: !!synth,
  supportsListening: !!Recognition,
  speaking: false,
  natural: false,
  isBusy() { return playing || queue.length > 0; },
  listVoices() { return synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)).map((v) => v.name) : []; },
  setVoice(name) { chosenName = name || ""; chosen = null; },
  setPitch(p) { pitchBase = p; },
  setTune(t) { petTune = t || 1; },

  // Speak while the answer is still being written: each finished sentence is spoken right away.
  speaker({ onStart, onEnd, onWord } = {}) {
    const myEpoch = epoch;
    let spoken = 0, pending = 0, finished = false, started = false, over = false;
    const check = () => { if (finished && pending === 0 && !over) { over = true; onEnd?.(); } };
    const say = (sentence) => {
      if (!synth || !sentence.trim() || myEpoch !== epoch) return;
      pending++;
      const line = { pre: null };
      if (voice.natural && performance.now() >= natRest) {
        const t = clean(sentence);
        if (t) { line.pre = synthesize(t, { speed: 1.05 / natRatio(), skip: () => myEpoch !== epoch }); line.pre.catch(() => {}); }
      }
      queue.push({
        pre: line.pre,
        text: sentence,
        onStart: () => { if (!started) { started = true; onStart?.(); } },
        onWord,
        onDone: () => { pending--; check(); },
      });
      pump();
    };
    return {
      feed(full) {
        // start talking sooner: the very first piece may end at a comma once it is long enough
        if (spoken === 0 && !/[.!?]/.test(full)) {
          const m = full.match(/^[\s\S]{22,}?[,;:\u2014](\s)/);
          if (m && m[0].trim().split(/\s+/).length >= 4) { chunks(m[0]).forEach(say); spoken += m[0].length; }
        }
        for (;;) {
          const m = full.slice(spoken).match(/^[\s\S]*?[.!?]+(\s|$)/);
          if (!m || m[0].trim().length < 4) break;
          chunks(m[0]).forEach(say);
          spoken += m[0].length;
        }
      },
      end(full) {
        finished = true;
        const rest = full.slice(spoken);
        if (rest.trim()) chunks(rest).forEach(say);
        spoken = full.length;
        check();
      },
      stop() { voice.stop(); finished = true; pending = 0; check(); },
    };
  },

  // read a list of pieces one after another; returns a stop function
  readAll(pieces, { onStart, onEnd, onWord } = {}) {
    if (!synth) { onEnd?.(); return () => {}; }
    this.stop();
    let left = pieces.flatMap(chunks).length;
    let stopped = false;
    onStart?.();
    pieces.flatMap(chunks).forEach((p, i, all) => queue.push({ text: p, pitch: 1.22, rate: 1.0, onWord, onDone: () => { if (--left === 0 && !stopped) { onEnd?.(); } } }));
    pump();
    return () => { stopped = true; voice.stop(); onEnd?.(); };
  },

  stop() {
    gen++;
    epoch++;
    const dropped = queue.splice(0);
    if (playing && current) dropped.push(current);
    playing = false;
    current = null;
    lastCancel = performance.now();
    synth?.cancel();
    try { player?.pause(); } catch { /* ignore */ }
    naturalCleanup?.();
    naturalCleanup = null;
    liveUtterance = null;
    this.speaking = false;
    lips.end();                       // the mouth shuts now, whatever the engine does later
    dropped.forEach((i) => i.onDone?.());
  },

  setMouth(hooks) { lips = createLipsync(hooks); },
  get lips() { return lips; },
  // call inside the first tap: iOS only lets sound start from a gesture
  unlock() {
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth?.speak(u); } catch { /* ignore */ }
    try {
      const a = getPlayer();
      a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
      a.play().then(() => a.pause()).catch(() => {});
    } catch { /* ignore */ }
  },

  // Listen like a patient friend: never cut in while you are still talking.
  // Chrome ends its own listening session now and then, so we quietly start it again and keep
  // everything you said. We only decide you are done after a pause that fits what you were saying.
  listen({ onInterim, onFinal, onEnd, onError, onSpeech, endpoint } = {}) {
    if (!Recognition) { onError?.("unsupported"); return null; }
    let finalText = "", interim = "";
    let silenceTimer = null, delivered = false, stopRequested = false, rec = null, fatal = false;
    const startedAt = Date.now();
    const lang = navigator.language || "en-US";

    const heard = () => (finalText + " " + interim).replace(/\s+/g, " ").trim();
    // how long to wait after the last word before assuming you are finished
    const pauseFor = (t) => {
      if (endpoint) return endpoint(t);
      if (!t) return 8000; // nothing said yet: give time to start
      const words = t.split(/\s+/).length;
      const dangling = /(\b(and|but|so|because|or|then|um+|uh+|er|like|the|a|an|to|of|with|that|if|when|my|i|is|are|was|about|for|in|on|at)\b|[,;:-])\s*$/i.test(t);
      if (dangling) return 3600;
      if (words < 4) return 2600;
      if (/[.!?]$/.test(t)) return 1600;
      return 2100;
    };
    const finish = () => {
      if (delivered) return;
      delivered = true;
      clearTimeout(silenceTimer);
      const t = heard();
      if (fatal) { /* error already reported */ } else if (t) onFinal?.(t); else onError?.("nospeech");
      onEnd?.();
    };
    const arm = () => { clearTimeout(silenceTimer); silenceTimer = setTimeout(() => api.stop(), pauseFor(heard())); };

    const open = () => {
      const r = new Recognition();
      rec = r;
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onspeechstart = () => { clearTimeout(silenceTimer); onSpeech?.(); };
      r.onresult = (e) => {
        interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += (finalText ? " " : "") + res[0].transcript.trim();
          else interim += res[0].transcript;
        }
        onInterim?.(heard());
        onSpeech?.();
        arm();
      };
      r.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return; // onend decides what to do
        fatal = true;
        stopRequested = true;
        clearTimeout(silenceTimer);
        onError?.(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : "failed");
      };
      r.onend = () => {
        if (delivered) return;
        // keep what was heard, then pick the microphone back up unless we are really done
        if (interim) { finalText += (finalText ? " " : "") + interim.trim(); interim = ""; }
        if (!stopRequested && Date.now() - startedAt < 150000) {
          try { open(); return; } catch { /* fall through and finish */ }
        }
        finish();
      };
      r.start();
    };

    const api = {
      stop() { stopRequested = true; clearTimeout(silenceTimer); try { rec?.stop(); } catch { finish(); } },
      cancel() { delivered = true; stopRequested = true; clearTimeout(silenceTimer); try { rec?.abort(); } catch { /* ignore */ } },
    };
    try { open(); } catch { onError?.("failed"); return null; }
    arm();
    return api;
  },
};
