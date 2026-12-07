// Drag-to-mouth feeding. Snacks sit on a little tray in the pet's world; pick one up, carry it to the mouth.
// DOM sprites over the canvas: free hit-testing, free touch, and they sit above the 3D picture.
import { SNACKS, snackFrames } from "./snacks.js";

const TRAY = ["cookie", "berry", "onigiri", "icecream"];
const SIZE = 64;        // px of a snack on the tray
const HELD = 1.25;      // scale while carried
const EAT_R = 0.95;     // release within this many face-radii of the mouth = eaten

export function initDragFeed({ stage, creature, canDrag = () => true, onEat, onFull, isFull = () => false, onPick, onDoc }) {
  const tray = document.createElement("div");
  tray.id = "snack-tray";
  tray.setAttribute("role", "group");
  tray.setAttribute("aria-label", "Snacks. Drag one to her mouth, or press it to offer it.");
  tray.innerHTML = `<div class="tray-top"></div>`;
  stage.appendChild(tray);
  const live = document.createElement("div"); // screen reader line
  live.className = "sr-only"; live.setAttribute("aria-live", "polite");
  stage.appendChild(live);

  const frames = {};
  const slots = {};
  // pixel mode: snacks are redrawn on a tiny grid with hard edges and few colours
  const isPix = () => document.body.classList.contains("pixel");
  const urlOf = (c) => {
    if (!isPix()) return c.toDataURL();
    const N = 32, o = document.createElement("canvas"); o.width = o.height = N;
    const g = o.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, N, N);
    const im = g.getImageData(0, 0, N, N), a = im.data;
    for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i + 3] > 110 ? 255 : 0; for (let k = 0; k < 3; k++) a[i + k] = Math.round(a[i + k] / 40) * 40; }
    g.putImageData(im, 0, 0);
    return o.toDataURL();
  };
  const restyle = () => { for (const k of Object.keys(slots)) { const f = frames[k]; const img = slots[k].querySelector("img"); if (f && img) img.src = urlOf(f[0]); } };
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("calm");

  function addSlot(key, delay = 0) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "snack-item"; b.dataset.key = key;
    b.setAttribute("aria-label", `Offer a ${SNACKS[key].name}`);
    b.style.setProperty("--d", `${delay}ms`);
    const img = new Image(); img.alt = ""; img.draggable = false;
    snackFrames(key).then((f) => { frames[key] = f; img.src = urlOf(f[0]); });
    b.appendChild(img);
    tray.appendChild(b);
    slots[key] = b;
    bind(b, key);
  }
  TRAY.forEach((k, i) => addSlot(k, i * 70));

  // the inbox box: a dashed slot that says "Add a PDF" until a file is staged, then holds a PDF card
  let docFile = null;
  const box = document.createElement("div");
  box.id = "pdf-box";
  box.innerHTML = `<span class="box-lip"></span>`;
  const docBtn = document.createElement("button");
  docBtn.type = "button"; docBtn.className = "snack-item doc empty"; docBtn.dataset.key = "pdf";
  docBtn.setAttribute("aria-label", "Add a PDF. Choose a file, then drag it to her mouth.");
  const docImg = new Image(); docImg.alt = ""; docImg.draggable = false;
  const docTag = document.createElement("span"); docTag.className = "doc-tag"; docTag.textContent = "Add a PDF";
  docBtn.append(docImg, docTag);
  box.appendChild(docBtn);
  stage.appendChild(box);
  slots.pdf = docBtn;
  bind(docBtn, "pdf");
  snackFrames("pdf").then((f) => { frames.pdf = f; docImg.src = urlOf(f[0]); });
  const shortName = (n) => (n.length > 16 ? n.slice(0, 13) + "..." : n);
  function stageDoc(file) {
    docFile = file;
    docBtn.classList.remove("empty"); docBtn.classList.add("pop");
    docTag.textContent = shortName(file.name);
    docBtn.setAttribute("aria-label", `${file.name}. Drag it to her mouth, or press Enter to feed it.`);
    live.textContent = `${file.name} is in the box.`;
    setTimeout(() => docBtn.classList.remove("pop"), 500);
  }
  function emptyDoc() {
    docFile = null;
    docBtn.classList.add("empty"); docBtn.classList.remove("gone");
    docTag.textContent = "Add a PDF";
    docBtn.setAttribute("aria-label", "Add a PDF. Choose a file, then drag it to her mouth.");
  }

  const rectOf = (n) => { const r = stage.getBoundingClientRect(), b = n.getBoundingClientRect(); return { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, r }; };

  function ghostFor(key) {
    const g = document.createElement("div");
    g.className = "snack-ghost";
    const sh = document.createElement("i"); sh.className = "shadow";
    const im = new Image(); im.alt = ""; im.draggable = false; im.src = urlOf(frames[key][0]);
    g.append(sh, im);
    stage.appendChild(g);
    return { g, im, sh };
  }
  const place = (G, x, y, rot, sc, lift) => {
    G.g.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    G.im.style.transform = `rotate(${rot}deg) scale(${sc})`;
    G.sh.style.transform = `translate(-50%,0) translateY(${lift}px) scale(${Math.max(0.5, 1 - lift / 260)})`;
    G.sh.style.opacity = String(Math.max(0.15, 0.5 - lift / 300));
  };

  let busy = false;
  function bind(btn, key) {
    let d = null;
    btn.addEventListener("pointerdown", (e) => {
      if (busy || !canDrag() || !frames[key] || e.button > 0) return;
      if (key === "pdf" && !docFile) return;
      e.preventDefault();
      const s = stage.getBoundingClientRect();
      const home = rectOf(btn);
      const touch = e.pointerType === "touch";
      d = { id: e.pointerId, key, home, G: ghostFor(key), x0: e.clientX, y0: e.clientY, vx: 0, px: e.clientX - s.left, py: e.clientY - s.top, rot: 0, moved: 0, touch, lift: 0, s, raf: 0, tx: e.clientX, ty: e.clientY };
      btn.classList.add("lifted");
      try { btn.setPointerCapture(e.pointerId); } catch {}
      d.lp = performance.now();
      const loop = () => {
        if (!d) return;
        const dt = Math.min(0.05, (performance.now() - d.lp) / 1000); d.lp = performance.now();
        const off = d.touch ? -34 : 0; // finger never hides the snack
        const gx = d.tx - d.s.left, gy = d.ty - d.s.top + off;
        const nx = d.px + (gx - d.px) * Math.min(1, dt * 22), ny = d.py + (gy - d.py) * Math.min(1, dt * 22);
        const v = (nx - d.px) / Math.max(dt, 0.001);
        d.px = nx; d.py = ny;
        d.rot += (Math.max(-26, Math.min(26, v * 0.035)) - d.rot) * Math.min(1, dt * 12) + Math.sin(performance.now() / 110) * (reduce() ? 0 : 0.25);
        d.lift += (Math.min(200, Math.max(0, d.home.y - d.py) + 18) - d.lift) * Math.min(1, dt * 10);
        const sc = d.moved > 6 ? HELD : 1 + (HELD - 1) * Math.min(1, d.moved / 6);
        place(d.G, d.px, d.py, d.rot, sc, d.lift * 0.5);
        d.dist = creature.offerAt(d.tx, d.ty + off);
        d.raf = requestAnimationFrame(loop);
      };
      loop();
    });
    btn.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id) return;
      d.tx = e.clientX; d.ty = e.clientY;
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x0, e.clientY - d.y0));
    });
    const up = async (e) => {
      if (!d || e.pointerId !== d.id) return;
      const D = d; d = null; cancelAnimationFrame(D.raf);
      btn.classList.remove("lifted");
      const off = D.touch ? -34 : 0;
      const m = creature.mouthPx();
      const dist = m ? Math.hypot(D.tx - m.x, D.ty + off - m.y) / Math.max(m.R * EAT_R, 56) * EAT_R : 99;
      if (e.type === "pointercancel") { creature.offerAt(null); return fall(D, btn, false); }
      if (D.moved < 6) { creature.offerAt(null); return offer(key, D.G, btn); }  // a tap = offer it (same path as keyboard)
      if (dist < EAT_R) return eat(key, D.G, btn, D.px, D.py);
      creature.offerAt(null);
      fall(D, btn, true);
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("keydown", (e) => { if (key === "pdf" && !docFile) return; if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); offer(key, ghostFor(key), btn); } });
    btn.addEventListener("click", (e) => {
      if (key === "pdf" && !docFile) { if (canDrag()) onPick?.(); return; }
      if (e.detail === 0 && !busy) offer(key, ghostFor(key), btn);
    }); // assistive tech "activate"
  }

  // it drops with a bounce and rolls back to its place on the tray
  function fall(D, btn, bounce) {
    const { G } = D;
    busy = true;
    const floor = D.home.y;
    let y = D.py, vy = 0, x = D.px, hops = 0;
    const tx = D.home.x;
    let last = performance.now();
    const step = () => {
      const now = performance.now(), dt = Math.min(0.04, (now - last) / 1000); last = now;
      vy += 2600 * dt; y += vy * dt;
      x += (tx - x) * Math.min(1, dt * 3);
      if (y >= floor) { y = floor; vy = -vy * 0.45; if (++hops > 2 || Math.abs(vy) < 90) { place(G, x, floor, 0, 1, 0); setTimeout(() => { G.g.remove(); btn.classList.remove("gone"); busy = false; }, 80); return; } }
      place(G, x, y, Math.sin(y / 25) * 6 * (1 - hops / 3), 1, Math.max(0, floor - y) * 0.5);
      requestAnimationFrame(step);
    };
    btn.classList.add("gone");
    requestAnimationFrame(step);
  }

  // glide from where it is to the mouth, then she eats it
  async function glide(G, x0, y0) {
    const m = creature.mouthPx(), s = stage.getBoundingClientRect();
    const tx = m.x - s.left, ty = m.y - s.top + 4;
    const T = reduce() ? 1 : 420, t0 = performance.now();
    await new Promise((res) => {
      const f = () => {
        const a = Math.min(1, (performance.now() - t0) / T), e = a * a * (3 - 2 * a);
        place(G, x0 + (tx - x0) * e, y0 + (ty - y0) * e - Math.sin(a * Math.PI) * 30, 0, HELD - 0.45 * e, (1 - e) * 20);
        creature.offerAt(tx + s.left, ty + s.top);
        a < 1 ? requestAnimationFrame(f) : res();
      };
      f();
    });
    return { tx, ty };
  }

  async function offer(key, G, btn) {   // keyboard / screen reader / tap
    if (busy) return;
    const from = rectOf(btn);
    G.g.style.display = "";
    place(G, from.x, from.y, 0, 1, 0);
    btn.classList.add("gone");
    await eat(key, G, btn, from.x, from.y);
  }

  async function eat(key, G, btn, x0, y0) {
    busy = true; btn.classList.add("gone");
    if (key === "pdf") return eatDoc(G, btn, x0, y0);
    if (isFull()) {                     // not hungry: polite no, snack goes home
      creature.offerAt(null); creature.nope(); onFull?.(key);
      live.textContent = "She is full and shakes her head.";
      return fall({ G, px: x0, py: y0, home: rectOf(btn) }, btn, true);
    }
    const { tx, ty } = await glide(G, x0, y0);
    G.sh.style.opacity = "0";
    live.textContent = `She is eating the ${SNACKS[key].name}.`;
    // bite frames: the sprite itself gets nibbled while she chews
    const eaten = creature.chew(1900, (n) => { if (n < 3) G.im.src = urlOf(frames[key][n]); else G.g.style.opacity = "0"; });
    onEat?.(key, "bite");
    G.sh.style.display = "none";
    const wob = setInterval(() => { G.g.style.transform = `translate(${tx}px,${ty + Math.sin(performance.now() / 70) * 2}px) translate(-50%,-50%)`; G.im.style.transform = `rotate(${Math.sin(performance.now() / 90) * 4}deg) scale(0.8)`; }, 30);
    await eaten;
    clearInterval(wob);
    G.g.remove();
    await onEat?.(key, "done");
    refill(key, btn);
    busy = false;
  }

  // the document: she chews while the file is read, the card shrinks as pages go by
  async function eatDoc(G, btn, x0, y0) {
    const file = docFile;
    const { tx, ty } = await glide(G, x0, y0);
    G.sh.style.display = "none";
    live.textContent = `She is reading ${file.name}.`;
    let p = 0, done = false;
    const run = Promise.resolve(onDoc?.(file, (v) => { p = Math.max(p, Math.min(1, v)); })).catch(() => {}).finally(() => { done = true; });
    const wob = setInterval(() => {
      const sc = 0.85 - 0.5 * p;
      G.g.style.transform = `translate(${tx}px,${ty + Math.sin(performance.now() / 70) * 2}px) translate(-50%,-50%)`;
      G.im.style.transform = `rotate(${Math.sin(performance.now() / 90) * 4}deg) scale(${sc})`;
      const n = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
      if (G._n !== n) { G._n = n; G.im.src = urlOf(frames.pdf[n]); }
    }, 30);
    while (!done) { await Promise.race([creature.chew(1100), run]); }
    clearInterval(wob);
    G.g.remove();
    emptyDoc();
    busy = false;
  }

  function refill(key, btn) {         // a fresh one pops onto the tray
    btn.classList.remove("gone"); btn.classList.add("pop");
    setTimeout(() => btn.classList.remove("pop"), 500);
  }
  return { tray, slots, restyle, stageDoc, offerDoc() { if (docFile && !busy) offer("pdf", ghostFor("pdf"), docBtn); }, get hasDoc() { return !!docFile; }, get busy() { return busy; } };
}
