// One-on-one voice chat: a full-screen "call" with your pet.
// You never type. She listens, thinks and talks, and you can jump in at any time (tap, Space or Esc).
// The microphone is off while she speaks (so she can never hear herself); tapping "Jump in" stops her.

const $ = (id) => document.getElementById(id);

const STATES = {
  listening:   { pill: "I'm listening",          big: "Just talk",  icon: "mic",   hint: "Start talking whenever you like" },
  hearing:     { pill: "Hearing you",            big: "I'm done",   icon: "check", hint: "Tap when you're done, or just pause" },
  thinking:    { pill: "Thinking",               big: "Stop",       icon: "stop",  hint: "One moment..." },
  speaking:    { pill: "Talking · tap to jump in", big: "Jump in",  icon: "hand",  hint: "Tap or press Space to jump in" },
  interrupted: { pill: "Oh! Go ahead",           big: "I'm done",   icon: "check", hint: "Go ahead, I'm listening" },
  muted:       { pill: "Mic is off",             big: "Talk again", icon: "mic",   hint: "Tap to turn the mic back on" },
  paused:      { pill: "Paused",                 big: "Continue",   icon: "mic",   hint: "Tap to continue" },
  oops:        { pill: "I can't hear you",       big: "Try again",  icon: "redo",  hint: "Check your microphone permission" },
  summary:     { pill: "That was fun!",          big: "",           icon: "mic",   hint: "" },
};
const ICONS = {
  mic: '<path fill="currentColor" d="M12 2.5a3.5 3.5 0 0 0-3.5 3.5v5.5a3.5 3.5 0 0 0 7 0V6A3.5 3.5 0 0 0 12 2.5Zm-6.2 8.7a.9.9 0 0 0-1.8.2 8 8 0 0 0 7.1 7.9V21.5H9.5a.9.9 0 0 0 0 1.8h5a.9.9 0 0 0 0-1.8h-1.6v-2.2A8 8 0 0 0 20 11.4a.9.9 0 0 0-1.8-.2 6.2 6.2 0 0 1-12.4 0Z"/>',
  check: '<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor"/>',
  hand: '<path fill="currentColor" d="M9 3.2a1.3 1.3 0 0 1 2.6 0V9h.4V4.4a1.3 1.3 0 0 1 2.6 0V9h.4V6a1.3 1.3 0 0 1 2.6 0v8.2c0 3.6-2.4 6.5-6 6.5-2.2 0-3.6-.9-4.8-2.6L4.4 14c-.5-.8.5-1.7 1.3-1.2L8 14V4.5L9 3.2Z"/>',
  redo: '<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/>',
};

// How long to wait after your last word, depending on what you said. Quicker than dictation, never rude.
export function pauseForVoice(t, slow = 1) {
  if (!t) return 8000;
  const words = t.trim().split(/\s+/).length;
  let ms;
  if (/(\b(and|but|so|because|or|then|um+|uh+|er|like|the|a|an|to|of|with|that|if|when|my|i|is|are|was|about|for|in|on|at)\b|[,;:-])\s*$/i.test(t)) ms = 2200;
  else if (/\?\s*$/.test(t) || /[.!]\s*$/.test(t)) ms = 900;
  else if (words <= 2) ms = 1000;
  else ms = 1300;
  return Math.round(ms * slow);
}

export function createVoiceChat({ voice, creature, ask, abort, hooks = {} }) {
  const root = $("vchat");
  const vc = { open: false, state: "closed", turns: [], rec: null, muted: false, timers: new Set(), id: 0, quiet: 0, startedAt: 0, opener: null, wake: null, caps: false, slow: 1 };
  try { vc.caps = localStorage.getItem("mochi.vc.caps") === "1"; } catch { /* ignore */ }

  const later = (fn, ms) => { const t = setTimeout(() => { vc.timers.delete(t); fn(); }, ms); vc.timers.add(t); return t; };
  const clearTimers = () => { vc.timers.forEach(clearTimeout); vc.timers.clear(); };

  function go(next) {
    if (!STATES[next]) return;
    vc.state = next;
    const s = STATES[next];
    root.dataset.state = next;
    if (next === "hearing") showMochi("");
    $("vc-pill-text").textContent = s.pill;
    $("vc-big-label").textContent = s.big;
    $("vc-big-icon").innerHTML = ICONS[s.icon];
    $("vc-hint").textContent = s.hint;
    clearInterval(vc.thinkTick);
    if (next === "thinking") {
      // a slow answer keeps her busy on screen: dots, orbiting sparkles, and a line that changes now and then
      const lines = ["One moment...", "Hmm, let me think...", "Still thinking...", "Almost there...", "That's a big one!"];
      let n = 0;
      vc.thinkTick = setInterval(() => { if (vc.state !== "thinking") return; n = Math.min(lines.length - 1, n + 1); $("vc-hint").textContent = lines[n]; try { if (n % 2 === 0) creature.bounce?.(); } catch { /* optional */ } }, 2600);
    }
    $("vc-big").hidden = next === "summary";
    $("vc-big").setAttribute("aria-label", s.big || "");
    hooks.announce?.(s.pill.split(" · ")[0]);
    try {
      creature.setListening(next === "listening" || next === "hearing" || next === "interrupted");
      if (next === "thinking") creature.setMood("thinking");
      else if (next === "speaking") creature.setMood("happy");
      else if (next === "interrupted") { creature.setMood("curious"); creature.bounce?.(); }
      else if (next === "muted" || next === "paused") creature.setMood("sleepy");
      else if (next === "oops") creature.setMood("curious");
      else if (next === "listening") creature.setMood("idle");
    } catch { /* the face is optional */ }
  }

  const showUser = (t, interim) => {
    const u = $("vc-user");
    u.textContent = t ? "You: " + t : "";
    u.classList.toggle("interim", !!interim);
  };
  const showMochi = (t, cut) => { $("vc-mochi").textContent = (t || "") + (cut ? " …" : ""); };

  // ---------- listening ----------
  function listen() {
    if (!vc.open || vc.state === "summary") return;
    if (vc.muted) { go("muted"); return; }
    vc.rec?.cancel(); vc.rec = null;
    go("listening");
    let got = false;
    const myId = vc.id;
    const r = voice.listen({
      endpoint: (t) => pauseForVoice(t, vc.slow),
      onSpeech: () => { if (vc.state === "listening" && myId === vc.id) go("hearing"); },
      onInterim: (t) => { if (myId !== vc.id) return; showUser(t, true); if (vc.state === "listening") go("hearing"); },
      onFinal: (t) => { if (myId !== vc.id) return; got = true; vc.quiet = 0; vc.rec = null; send(t); },
      onError: (kind) => {
        if (got || myId !== vc.id) return;
        vc.rec = null;
        if (kind === "denied") { go("oops"); $("vc-hint").textContent = "Your browser said no to the microphone. Allow it in the address bar, then tap Try again."; return; }
        if (kind === "nospeech") {
          showUser("");
          if (++vc.quiet >= 3) { vc.quiet = 0; vc.muted = true; syncMute(); go("muted"); $("vc-hint").textContent = "I'll wait here. Tap to talk."; return; }
          later(listen, 200);
          return;
        }
        go("oops");
      },
    });
    if (!r) { go("oops"); return; }
    vc.rec = r;
  }

  // ---------- one turn ----------
  function send(text) {
    text = (text || "").trim();
    if (!text) { listen(); return; }
    const myId = ++vc.id;
    showUser(text, false);
    showMochi("");
    vc.turns.push({ who: "me", text });
    go("thinking");
    hooks.onThinking?.();
    let spokeAny = false;
    const turn = { who: "mochi", text: "", interrupted: false };
    ask(text, {
      onCaption: (t) => { if (myId === vc.id) { turn.text = t; if (vc.caps) showMochi(t); } },
      onSpeakStart: () => { if (myId === vc.id) { spokeAny = true; go("speaking"); } },
      onSpoken: (final) => {
        if (myId !== vc.id) return;
        turn.text = final || turn.text;
        if (turn.text) vc.turns.push(turn);
        hooks.onTurnDone?.(turn);
        if (vc.muted) go("muted"); else later(listen, 250);
      },
    }).catch(() => { if (myId === vc.id && !spokeAny) { showMochi("Oops, my brain tripped. Can you say that again?"); later(listen, 600); } });
  }

  function interrupt() {
    if (vc.state !== "speaking" && vc.state !== "thinking") return;
    vc.id++;
    const said = abort();
    if (said) { vc.turns.push({ who: "mochi", text: said, interrupted: true }); showMochi(said, true); }
    go("interrupted");
    later(listen, 280);
  }

  function bigAction() {
    switch (vc.state) {
      case "listening": listen(); break;                       // nudge a stuck recognizer
      case "hearing": case "interrupted": vc.rec?.stop(); break; // "I'm done": send what was heard now
      case "thinking": case "speaking": interrupt(); break;
      case "muted": case "paused": vc.muted = false; syncMute(); listen(); break;
      case "oops": listen(); break;
      default: break;
    }
  }

  function syncMute() {
    const b = $("vc-mute");
    b.setAttribute("aria-pressed", String(vc.muted));
    b.querySelector(".lbl").textContent = vc.muted ? "Unmute" : "Mute";
  }
  function toggleMute() {
    vc.muted = !vc.muted;
    syncMute();
    if (vc.muted) {
      if (vc.state === "listening" || vc.state === "hearing" || vc.state === "interrupted") { vc.id++; vc.rec?.cancel(); vc.rec = null; showUser(""); go("muted"); }
    } else if (vc.state === "muted" || vc.state === "oops") listen();
  }

  function toggleCaps() {
    vc.caps = !vc.caps;
    try { localStorage.setItem("mochi.vc.caps", vc.caps ? "1" : "0"); } catch { /* ignore */ }
    root.classList.toggle("nocaps", !vc.caps);
    $("vc-cc").setAttribute("aria-pressed", String(vc.caps));
  }

  // ---------- open / close ----------
  async function open() {
    if (vc.open) return;
    vc.open = true; vc.turns = []; vc.muted = false; vc.quiet = 0; vc.startedAt = Date.now(); vc.id++;
    vc.opener = document.activeElement;
    try { voice.unlock?.(); } catch { /* ignore */ }
    try { vc.wake = await navigator.wakeLock?.request("screen"); } catch { vc.wake = null; }
    hooks.mount?.($("vc-stage"));
    root.hidden = false;
    document.getElementById("app")?.setAttribute("inert", "");
    root.classList.toggle("nocaps", !vc.caps);
    $("vc-cc").setAttribute("aria-pressed", String(vc.caps));
    $("vc-summary").hidden = true;
    $("vc-controls").hidden = false;
    $("vc-name").textContent = hooks.name?.() || "Mochi";
    showUser(""); showMochi(""); syncMute();
    go("listening");
    $("vc-big").focus();
    hooks.onOpen?.();
    // a short hello, then listen
    const myId = vc.id;
    const hello = hooks.hello?.() || "Hi! I'm listening.";
    go("thinking");
    vc.turns.length = 0;
    const sp = voice.speaker({ onStart: () => { if (myId === vc.id) go("speaking"); }, onEnd: () => { if (myId === vc.id) later(listen, 250); } });
    showMochi(hello);
    sp.end(hello);
    vc.helloSp = sp;
  }

  function end() {
    if (!vc.open || vc.state === "summary") return;
    vc.id++;
    clearTimers();
    vc.rec?.cancel(); vc.rec = null;
    try { abort(); } catch { /* ignore */ }
    try { voice.stop(); } catch { /* ignore */ }
    if (vc.turns.length) showSummary(); else close();
  }

  function showSummary() {
    go("summary");
    const mins = Math.max(1, Math.round((Date.now() - vc.startedAt) / 60000));
    const n = vc.turns.filter((t) => t.who === "me").length;
    $("vc-sum-stats").textContent = `${mins} min · ${n} ${n === 1 ? "turn" : "turns"} talking with ${hooks.name?.() || "me"}`;
    $("vc-controls").hidden = true;
    $("vc-summary").hidden = false;
    $("vc-keep").focus();
  }

  function close() {
    clearTimers();
    try { vc.wake?.release(); } catch { /* ignore */ }
    vc.wake = null;
    hooks.unmount?.();
    root.hidden = true;
    document.getElementById("app")?.removeAttribute("inert");
    try { creature.setListening(false); } catch { /* ignore */ }
    vc.open = false; vc.state = "closed"; root.dataset.state = "closed";
    try { vc.opener?.focus?.(); } catch { /* ignore */ }
    hooks.onClose?.();
  }

  function choose(kind) {
    const turns = vc.turns.slice();
    if (kind === "keep") hooks.onKeep?.(turns);
    else if (kind === "text") download(turns);
    else hooks.onDiscard?.(turns);
    close();
  }
  function download(turns) {
    const nm = hooks.name?.() || "Mochi";
    const d = new Date();
    const body = `${nm} voice chat, ${d.toLocaleString()}\n\n` + turns.map((t) => `${t.who === "me" ? "You" : nm}: ${t.text}${t.interrupted ? " ..." : ""}`).join("\n") + "\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    a.download = `${nm}-voice-chat.txt`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- wiring ----------
  $("vc-big").addEventListener("click", bigAction);
  $("vc-mute").addEventListener("click", toggleMute);
  $("vc-end").addEventListener("click", end);
  $("vc-back").addEventListener("click", end);
  $("vc-cc").addEventListener("click", toggleCaps);
  $("vc-keep").addEventListener("click", () => choose("keep"));
  $("vc-save").addEventListener("click", () => choose("text"));
  $("vc-drop").addEventListener("click", () => choose("drop"));
  $("vc-stage").addEventListener("click", (e) => { if (e.target === $("vc-stage") && (vc.state === "speaking" || vc.state === "thinking")) interrupt(); });

  document.addEventListener("keydown", (e) => {
    if (!vc.open || root.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); end(); return; }
    if (e.key === "Tab") { // keep focus inside the call
      const items = [...root.querySelectorAll("button:not([hidden])")].filter((b) => b.offsetParent !== null && !b.closest("[hidden]"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "m" || e.key === "M") toggleMute();
    else if (e.key === "c" || e.key === "C") toggleCaps();
    else if (e.key === " " && !e.target.closest?.("button")) { e.preventDefault(); bigAction(); } // a focused button handles Space itself
  });

  document.addEventListener("visibilitychange", () => {
    if (!vc.open || vc.state === "summary") return;
    if (document.hidden) {
      vc.id++;
      vc.rec?.cancel(); vc.rec = null;
      try { abort(); voice.stop(); } catch { /* ignore */ }
      clearTimers();
      go("paused");
    }
  });

  return { open, end, get isOpen() { return vc.open; }, get state() { return vc.state; } };
}
