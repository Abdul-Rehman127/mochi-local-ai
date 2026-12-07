// Soft little sounds made with the Web Audio API (no audio files needed).

let ctx = null;
let enabled = true;
let volume = 0.8;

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
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * volume * 1.4), t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sound = {
  get enabled() { return enabled; },
  setEnabled(v) { enabled = v; },
  setVolume(v) { volume = Math.max(0, Math.min(1, v)); },
  poke() { tone(660, 0, 0.12); tone(880, 0.09, 0.16); },
  hello() { tone(523, 0, 0.14); tone(659, 0.12, 0.14); tone(784, 0.24, 0.22); },
  think() { tone(392, 0, 0.1, 0.03); },
  boop() { tone(520, 0, 0.07); tone(900, 0.06, 0.1); },
  eek() { tone(880, 0, 0.06, 0.05, "triangle"); tone(1175, 0.07, 0.09, 0.05, "triangle"); },
  giggle() { [784, 988, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.07, 0.06, 0.04, "triangle")); },
  boing(k = 0.5) { tone(260 + 160 * k, 0, 0.06, 0.05, "triangle"); tone(420 + 200 * k, 0.05, 0.1, 0.05, "triangle"); tone(330 + 140 * k, 0.12, 0.12, 0.04, "triangle"); },
  wave() { tone(659, 0, 0.1); tone(784, 0.1, 0.1); tone(988, 0.2, 0.16); },
  purr() { for (let i = 0; i < 6; i++) tone(120 + (i % 2) * 8, i * 0.08, 0.09, 0.02, "triangle"); },
  pop() { tone(900, 0, 0.05, 0.05); tone(500, 0.04, 0.08, 0.04); },
  beat(i = 0) { [262, 330, 392, 330][i % 4] && tone([262, 330, 392, 330][i % 4], 0, 0.12, 0.04, "triangle"); },
  done() { tone(784, 0, 0.1, 0.04); tone(988, 0.08, 0.18, 0.04); },
};
