// Soft little sounds made with the Web Audio API (no audio files needed).

let ctx = null;
let enabled = true;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, start, dur, vol = 0.05, type = "sine") {
  const a = audio();
  if (!a || !enabled) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sound = {
  get enabled() { return enabled; },
  setEnabled(v) { enabled = v; },
  poke() { tone(660, 0, 0.12); tone(880, 0.09, 0.16); },
  hello() { tone(523, 0, 0.14); tone(659, 0.12, 0.14); tone(784, 0.24, 0.22); },
  think() { tone(392, 0, 0.1, 0.03); },
  done() { tone(784, 0, 0.1, 0.04); tone(988, 0.08, 0.18, 0.04); },
};
