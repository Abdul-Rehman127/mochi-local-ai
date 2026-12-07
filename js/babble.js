// Mochi's own little voice: soft, high "animal crossing" style blips made with Web Audio.
// It plays while Mochi's words appear, so it never waits for the whole answer, works offline
// and needs no download. The words themselves are always shown on screen.

let ctx = null;
let master = null;
let vol = 0.8;
let profile = { wave: "triangle", dur: 1, vibrato: 0 }; // each friend has its own little voice

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = vol;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2600;
    master.connect(lp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

const VOWELS = "aeiouy";
function blip(ch, pitch) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime;
  const idx = ch.toLowerCase().charCodeAt(0) - 96;
  const vowel = VOWELS.includes(ch.toLowerCase());
  // each letter gets its own note in a happy major-ish range
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const step = scale[((idx % 8) + 8) % 8] + (vowel ? 0 : -2);
  const f = pitch * Math.pow(2, step / 12) * (1 + (Math.random() - 0.5) * 0.03);
  const dur = (vowel ? 0.16 : 0.09) * profile.dur;
  const osc = a.createOscillator();
  const osc2 = a.createOscillator();
  const g = a.createGain();
  osc.type = profile.wave;
  osc2.type = "sine";
  osc.frequency.setValueAtTime(f * 0.94, t0);
  osc.frequency.exponentialRampToValueAtTime(f * 1.06, t0 + dur * 0.8);
  osc2.frequency.setValueAtTime(f * 2, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vowel ? 0.045 : 0.025, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  osc2.connect(g);
  g.connect(master);
  if (profile.vibrato) {
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.frequency.value = profile.vibrato; lg.gain.value = f * 0.012;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t0); lfo.stop(t0 + dur + 0.03);
  }
  osc.start(t0);
  osc2.start(t0);
  osc.stop(t0 + dur + 0.03);
  osc2.stop(t0 + dur + 0.03);
}

export function createBabbler({ onActive, onLetter } = {}) {
  let enabled = true;
  let pitch = 330;
  const lines = [];
  let text = "";
  let pos = 0;
  let timer = null;
  let active = false;
  let ended = true;

  const setActive = (v) => { if (active !== v) { active = v; onActive?.(v); } };

  function step() {
    // grab the next letter (skip spaces and symbols, pause at punctuation)
    while (pos < text.length) {
      const ch = text[pos++];
      if (/[a-z]/i.test(ch)) {
        onLetter?.(ch);
        // a soft sound only on some vowels, so it hums instead of squeaks
        if (enabled && VOWELS.includes(ch.toLowerCase()) && pos % 3 !== 0) blip(ch, pitch);
        return 64 + Math.random() * 16;
      }
      if (/[.!?]/.test(ch)) return 260;
      if (/[,;:]/.test(ch)) return 140;
      if (ch === " ") return 22;
    }
    return 0;
  }

  function tick() {
    timer = null;
    const wait = step();
    if (wait) {
      timer = setTimeout(tick, wait);
    } else if (!ended) {
      // waiting for more words to arrive
      timer = setTimeout(tick, 60);
    } else if (lines.length) {
      text = lines.shift();
      pos = 0;
      timer = setTimeout(tick, 220);
    } else {
      setActive(false);
      onLetter?.(" ");
    }
  }

  return {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; },
    setPitch(p) { pitch = p; },
    setProfile(v) { profile = { wave: v.wave || "triangle", dur: v.dur || 1, vibrato: v.vibrato || 0 }; },
    setVolume(v) { if (master) master.gain.value = v; vol = v; },
    // call with the whole text so far; only the new letters are played
    feed(full) {
      if (!full.startsWith(text.slice(0, 12))) { text = ""; pos = 0; }
      text = full;
      ended = false;
      setActive(true);
      if (!timer) timer = setTimeout(tick, 0);
    },
    end() { ended = true; if (!timer) timer = setTimeout(tick, 0); },
    // say a whole short line
    // lines wait their turn instead of cutting each other off
    say(full) {
      if (active) { lines.push(full); return; }
      text = ""; pos = 0; this.feed(full); this.end();
    },
    stop() { lines.length = 0; clearTimeout(timer); timer = null; text = ""; pos = 0; ended = true; setActive(false); },
    unlock() { audio(); },
  };
}
