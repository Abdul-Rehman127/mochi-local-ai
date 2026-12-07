// Mochi's mouth. One clock moves the mouth whenever any voice is playing, so it can never get stuck.

const MAP = {
  a: "ah", h: "ah", e: "ee", i: "ee", y: "ee", o: "oh", u: "oh", w: "oh", q: "oh",
  m: "mm", b: "mm", p: "mm", f: "fv", v: "fv",
  s: "ee", z: "ee", t: "ee", d: "ee", n: "ee", l: "ee", r: "oh", c: "ee", k: "ee", g: "ee", j: "ee", x: "ee",
};
export const visemeFor = (ch) => MAP[ch.toLowerCase()] || "closed";

const CPS = 14.5;          // spoken characters per second at rate 1
const OPEN = ["ah", "ee", "oh"];
const GRACE = 450;         // ms the mouth rests shut between lines before "talking" ends

export function createLipsync({ setViseme, setTalking } = {}) {
  let src = null;          // { id, text, rate, audio, t0, bAt, bIdx }
  const holds = new Set(); // other sounds that count as talking (babble)
  let talking = false, idleSince = 0, lastVis = "closed", lastSwap = 0, timer = 0;

  const show = (v, now) => {
    if (v !== lastVis) {
      if (now - lastSwap < 55) v = lastVis;                       // hold each shape at least 55 ms
      else { lastVis = v; lastSwap = now; }
    } else if (v !== "closed" && now - lastSwap > 200) { v = "mm"; lastVis = v; lastSwap = now; } // long same shape: a tiny lip close
    setViseme?.(v);
  };
  const live = () => {
    if (holds.size) return true;
    if (!src) return false;
    if (src.audio) return !src.audio.paused && !src.audio.ended;
    return true;
  };
  const charAt = (now) => {
    const s = src;
    if (s.audio) {
      const d = s.audio.duration;
      return Number.isFinite(d) && d > 0 ? (s.audio.currentTime / d) * s.text.length : s.audio.currentTime * CPS;
    }
    const cps = CPS * (s.rate || 1);
    return s.bAt ? s.bIdx + ((now - s.bAt) / 1000) * cps : ((now - s.t0) / 1000) * cps;
  };
  function tick() {
    const now = performance.now();
    if (live()) {
      idleSince = 0;
      if (!talking) { talking = true; setTalking?.(true); }
      if (src) {
        const i = Math.floor(charAt(now));
        const ch = src.text[i];
        show(i >= src.text.length ? OPEN[Math.floor(now / 140) % 3] : /[a-z]/i.test(ch || "") ? visemeFor(ch) : "closed", now);
      }
    } else if (talking) {
      if (!idleSince) idleSince = now;
      setViseme?.("closed"); lastVis = "closed";
      if (now - idleSince > GRACE) { talking = false; setTalking?.(false); }
    }
    if (!talking && !src && !holds.size) { clearInterval(timer); timer = 0; }
  }
  const run = () => { if (!timer) timer = setInterval(tick, 50); tick(); };

  return {
    start(id, { text = "", rate = 1, audio = null } = {}) { src = { id, text, rate, audio, t0: performance.now(), bAt: 0, bIdx: 0 }; run(); },
    boundary(id, charIndex) { if (src && src.id === id && !src.audio) { src.bAt = performance.now(); src.bIdx = charIndex; } },
    end(id) { if (src && (id === undefined || src.id === id)) src = null; run(); },
    hold(key, on) { if (on) holds.add(key); else holds.delete(key); run(); },
    get talking() { return talking; },
  };
}
