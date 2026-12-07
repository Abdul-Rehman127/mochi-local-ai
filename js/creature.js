// The Mochi creature: an SVG blob with eyes that follow the pointer and a few moods.

const SVG = `
<svg viewBox="0 0 220 200" role="img" aria-label="Mochi, a soft pink blob with big eyes">
  <ellipse cx="110" cy="186" rx="64" ry="9" fill="#000" opacity="0.08"/>
  <g class="body-wrap">
    <path d="M110 28 C 168 28, 196 78, 192 128 C 189 164, 160 180, 110 180
             C 60 180, 31 164, 28 128 C 24 78, 52 28, 110 28 Z"
          fill="var(--body)"/>
    <path d="M52 150 C 70 172, 150 172, 170 150 C 160 176, 60 176, 52 150 Z"
          fill="var(--body-shade)" opacity="0.7"/>
    <ellipse cx="62" cy="122" rx="14" ry="9" class="cheek"/>
    <ellipse cx="158" cy="122" rx="14" ry="9" class="cheek"/>

    <g class="eye" data-eye="left">
      <ellipse class="eye-white" cx="80" cy="98" rx="17" ry="20"/>
      <g class="pupil-group"><circle class="pupil" cx="80" cy="100" r="10"/><circle class="shine" cx="76" cy="95" r="3.5"/></g>
      <path class="lid" d="M66 100 Q80 110 94 100"/>
    </g>
    <g class="eye" data-eye="right">
      <ellipse class="eye-white" cx="140" cy="98" rx="17" ry="20"/>
      <g class="pupil-group"><circle class="pupil" cx="140" cy="100" r="10"/><circle class="shine" cx="136" cy="95" r="3.5"/></g>
      <path class="lid" d="M126 100 Q140 110 154 100"/>
    </g>

    <path class="mouth" d="M96 128 Q110 140 124 128"/>
  </g>
</svg>`;

const TALK = {
  ah: "M100 128 Q110 146 120 128 Q110 132 100 128 Z",
  ee: "M96 129 Q110 138 124 129 Q110 133 96 129 Z",
  oh: "M104 128 Q110 142 116 128 Q110 124 104 128 Z",
  mm: "M100 131 Q110 133 120 131",
  fv: "M100 131 Q110 133 120 131",
};
const MOUTHS = {
  idle: "M98 130 Q110 138 122 130",
  happy: "M92 126 Q110 150 128 126",
  thinking: "M104 132 Q110 128 116 132 Q110 140 104 132",
  sleepy: "M100 132 Q110 136 120 132",
  curious: "M98 132 Q110 128 122 134",
  hungry: "M100 136 Q110 128 120 136",
  eating: "M98 128 Q110 150 122 128 Q110 134 98 128 Z",
};

export function createCreature(root, { onPoke } = {}) {
  root.innerHTML = SVG;
  const svg = root.querySelector("svg");
  const pupils = [...root.querySelectorAll(".pupil-group")];
  const mouth = root.querySelector(".mouth");
  let talking = false;
  let mood = "idle";
  let sleepTimer = null;

  function setMood(next) {
    mood = next;
    root.classList.remove("thinking", "sleepy", "munch");
    if (next === "thinking") root.classList.add("thinking");
    if (next === "sleepy") root.classList.add("sleepy");
    if (next === "eating") root.classList.add("munch");
    mouth.setAttribute("d", MOUTHS[next] || MOUTHS.idle);
    if (next === "thinking") look(0, -5);
  }

  function look(dx, dy) {
    for (const p of pupils) p.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function bounce() {
    root.classList.remove("bounce");
    void root.offsetWidth; // restart the animation
    root.classList.add("bounce");
  }

  function wake() {
    clearTimeout(sleepTimer);
    if (mood === "sleepy") setMood("idle");
    sleepTimer = setTimeout(() => setMood("sleepy"), 90_000);
  }

  window.addEventListener("pointermove", (e) => {
    if (mood === "sleepy") return;
    const r = svg.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height * 0.5;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, dist / 220) * 6;
    if (mood !== "thinking") look((dx / dist) * reach, (dy / dist) * reach);
    wake();
  });

  root.addEventListener("click", () => {
    wake();
    bounce();
    setMood("happy");
    setTimeout(() => mood === "happy" && setMood("idle"), 1200);
    onPoke?.();
  });

  // random blinking
  (function blinkLoop() {
    setTimeout(() => {
      if (mood !== "sleepy") {
        root.classList.add("blink");
        setTimeout(() => root.classList.remove("blink"), 120);
      }
      blinkLoop();
    }, 2200 + Math.random() * 3000);
  })();

  wake();
  return { kind: "2d", setMood, bounce, wake, setAccessory() {}, setPet() {}, trick() {}, play() {}, setCharacter() {}, setTalking(v) { talking = !!v; if (!talking) { mouth.setAttribute("d", MOUTHS[mood] || MOUTHS.idle); mouth.style.fill = ""; } }, setCalm() {}, setListening() {}, setViseme(v) { if (!talking) return; const d = TALK[v]; mouth.setAttribute("d", d || MOUTHS[mood] || MOUTHS.idle); mouth.style.fill = d && d.endsWith("Z") ? "#3a2236" : ""; }, setPixel() {}, mouthScreen() { return { x: 0.5, y: 0.6 }; }, feedSnack() { return new Promise((r) => setTimeout(r, 2400)); }, setPaused() {}, setBusy() {}, headScreen() { return { x: 0.5, y: 0.1 }; }, snapshot() { return null; }, feedFood() { return new Promise((r) => setTimeout(r, 1500)); }, get mood() { return mood; } };
}
