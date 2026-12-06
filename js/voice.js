// Voice: Mochi speaks with the browser's built-in speech (runs on your device) and can listen.
// Note: in Chrome, listening (speech recognition) sends the audio to a cloud service, so it only
// runs when you press the mic button, never in the background.

const synth = typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

let chosen = null;
function pickVoice() {
  if (!synth) return null;
  const voices = synth.getVoices().filter((v) => /^en/i.test(v.lang));
  const prefer = [/samantha/i, /google uk english female/i, /aria/i, /zira/i, /jenny/i, /female/i, /karen/i, /moira/i];
  for (const re of prefer) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return v;
  }
  return voices[0] || null;
}
if (synth) synth.onvoiceschanged = () => { chosen = pickVoice(); };

export const voice = {
  supportsSpeech: !!synth,
  supportsListening: !!Recognition,
  enabled: false,
  speaking: false,

  // strip bits that sound silly when read out loud
  clean(text) {
    return text.replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();
  },

  speak(text, { onStart, onEnd } = {}) {
    if (!synth || !text) { onEnd?.(); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(this.clean(text));
    chosen = chosen || pickVoice();
    if (chosen) u.voice = chosen;
    u.pitch = 1.4;
    u.rate = 1.02;
    u.onstart = () => { this.speaking = true; onStart?.(); };
    u.onend = u.onerror = () => { this.speaking = false; onEnd?.(); };
    synth.speak(u);
  },

  // read a list of pieces one after another; returns a stop function
  readAll(pieces, { onStart, onEnd, onPiece } = {}) {
    if (!synth) { onEnd?.(); return () => {}; }
    synth.cancel();
    chosen = chosen || pickVoice();
    let stopped = false;
    let i = 0;
    const next = () => {
      if (stopped || i >= pieces.length) { this.speaking = false; onEnd?.(); return; }
      const u = new SpeechSynthesisUtterance(this.clean(pieces[i]));
      if (chosen) u.voice = chosen;
      u.pitch = 1.3;
      u.rate = 0.98;
      onPiece?.(i);
      u.onend = () => { i++; next(); };
      u.onerror = () => { this.speaking = false; onEnd?.(); };
      synth.speak(u);
    };
    this.speaking = true;
    onStart?.();
    next();
    return () => { stopped = true; synth.cancel(); this.speaking = false; onEnd?.(); };
  },

  stop() { synth?.cancel(); this.speaking = false; },

  listen({ onText, onEnd, onError } = {}) {
    if (!Recognition) { onError?.("Listening is not supported in this browser."); return null; }
    const r = new Recognition();
    r.lang = "en-US";
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => onText?.(e.results[0][0].transcript);
    r.onerror = (e) => onError?.(e.error === "not-allowed" ? "Mochi needs your OK to use the microphone." : "I couldn't hear that, sorry.");
    r.onend = () => onEnd?.();
    r.start();
    return r;
  },
};
