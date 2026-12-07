// The 3D Mochi (and any character the AI designs): a toon-shaded, outlined, squishy toy.
// Returns null if WebGL is not available so the page can fall back to the 2D creature.

import { snackFrames } from "./snacks.js";
import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";
import { Face } from "./face.js";
import { buildParts, measure } from "./spec.js";
import { PET_BUILDERS, createParticles } from "./pets3d.js";
import { createWorld, WORLD_CAM, INDOOR } from "./world3d.js";

const MOCHI_PINK = "#ffb0c6";
const FLOOR = 0;
const lowPower = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

// ---------- accessories (placed relative to the head centre, head radius = 1) ----------
function makeAccessory(id) {
  const g = new THREE.Group();
  const part = (geo, color, setup) => {
    const m = new THREE.Mesh(geo, toonMat(color));
    withOutline(m, "#9a3d62", 0.009);
    setup?.(m);
    g.add(m);
    return m;
  };
  if (id === "bow") {
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.2, 24, 16), "#ff5c8a", (m) => {
        m.scale.set(1.3, 0.8, 0.6); m.position.x = s * 0.21; m.rotation.z = s * 0.35;
      });
    }
    part(new THREE.SphereGeometry(0.1, 20, 14), "#ff3a72");
    g.position.set(0.5, 0.66, 0.3);
    g.rotation.z = -0.5;
  } else if (id === "leaf") {
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.2, 24, 16), "#7ed67e", (m) => {
        m.scale.set(1.5, 0.55, 0.35); m.position.set(s * 0.22, 0.18, 0); m.rotation.z = s * 0.6;
      });
    }
    part(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), "#5fb85f", (m) => { m.position.y = 0.05; });
    g.position.set(0, 0.88, 0);
  } else if (id === "party") {
    part(new THREE.ConeGeometry(0.28, 0.6, 28), "#8f7bff", (m) => { m.position.y = 0.3; });
    part(new THREE.SphereGeometry(0.08, 16, 12), "#ffe27a", (m) => { m.position.y = 0.64; });
    for (let i = 0; i < 3; i++) {
      part(new THREE.TorusGeometry(0.2 - i * 0.06, 0.018, 8, 28), "#ffe27a", (m) => {
        m.rotation.x = Math.PI / 2; m.position.y = 0.12 + i * 0.16;
      });
    }
    g.position.set(0, 0.8, 0);
    g.rotation.z = 0.12;
  } else if (id === "star") {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.1 : 0.22;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    part(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), "#ffd84a");
    g.position.set(-0.45, 0.78, 0.52);
    g.rotation.set(-0.5, 0.2, 0.3);
  }
  return g;
}

export function createCreature3D(root, { onPoke, onPlay } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !matchMedia("(pointer: coarse)").matches, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const phone = matchMedia("(pointer: coarse)").matches;
  let basePR = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
  renderer.setPixelRatio(basePR);
  const fullPR = basePR;
  let govLevel = 0, govSum = 0, govN = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.innerHTML = "";
  root.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Mochi, a soft pink blob with big sparkly eyes");
  canvas.style.display = "block";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  // two cameras in one: close on the pet in the open space, pulled back when a decorated room is shown
  const CAM_PLAIN = { y: 1.25, z: 7.4, look: 1.0 };
  const CAM_ROOM = { y: WORLD_CAM.y, z: WORLD_CAM.z, look: WORLD_CAM.look };
  const camNow = { ...CAM_PLAIN };
  const camTo = { ...CAM_PLAIN };
  const setCam = () => { camera.position.set(0, camNow.y, camNow.z); camera.lookAt(0, camNow.look, 0); };
  setCam();

  // soft warm light so toon shadows stay pink instead of grey
  const hemi = new THREE.HemisphereLight(0xfff4f8, 0xffa9c2, 1.6);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.5, 4, 5);
  scene.add(key);

  // ground shadow
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, "rgba(120,50,80,0.30)");
    grad.addColorStop(1, "rgba(120,50,80,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = FLOOR + 0.004;
  scene.add(shadow);

  // actor: feet at y = 0, squash and stretch scale about the feet
  const actor = new THREE.Group();
  scene.add(actor);
  let rig = null; // { root, face, headAnchor, arms?, jelly? }
  let accessoryId = null;
  let accessory = null;
  let characterName = "Mochi";
  let petId = "mochi";
  const particles = createParticles(scene);

  function disposeRig() {
    if (!rig) return;
    actor.remove(rig.root);
    rig.root.traverse((o) => o.geometry?.dispose()); // free the GPU buffers of the old friend (materials/textures are shared caches)
    rig = null;
  }

  // ---------- Mochi blob ----------
  function buildMochi() {
    const MS = 1.12;
    const geo = lowPower ? new THREE.SphereGeometry(1, 30, 22) : new THREE.SphereGeometry(1, 44, 32);
    const rest = new Float32Array(geo.attributes.position.array);
    for (let i = 0; i < rest.length; i += 3) {
      let y = rest[i + 1] * 0.92;
      const egg = 1 + Math.max(0, -y) * 0.07;
      if (y < -0.55) y = -0.55 + (y + 0.55) * 0.45;
      rest[i] *= egg;
      rest[i + 2] *= egg;
      rest[i + 1] = y;
    }
    geo.attributes.position.array.set(rest);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();

    const inner = new THREE.Group();
    inner.scale.setScalar(MS);
    inner.position.y = 0.717 * MS;
    const body = new THREE.Mesh(geo, toonMat(MOCHI_PINK));
    withOutline(body, "#b8527a", 0.011);
    inner.add(body);

    const face = new Face({ center: [0, 0, 0], radii: [1, 0.92, 1], eyeColor: "#9a63d6" });
    inner.add(face.group);

    // glossy highlight patch, painted on like in anime
    const hl = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    const s = face.surf(-0.5, 0.5, 0.03);
    hl.position.copy(s.pos);
    hl.lookAt(s.pos.clone().add(s.n));
    hl.rotateZ(0.6);
    hl.scale.set(0.2, 0.085, 1);
    hl.renderOrder = 4;
    inner.add(hl);

    // little arms and feet
    const arms = [], feetM = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), toonMat("#ff9fba"));
      arm.scale.set(0.16, 0.26, 0.16);
      arm.position.set(side * 0.97, -0.12, 0.1);
      arm.rotation.z = -side * 0.5;
      withOutline(arm, "#b8527a", 0.014);
      inner.add(arm);
      arms.push({ arm, side });
      const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), toonMat("#ff9fba"));
      foot.scale.set(0.3, 0.15, 0.36);
      foot.position.set(side * 0.42, -0.66, 0.5);
      withOutline(foot, "#b8527a", 0.014);
      inner.add(foot);
      feetM.push(foot);
    }
    const headAnchor = new THREE.Group();
    inner.add(headAnchor);
    return { root: inner, face, headAnchor, arms, geo, rest, body, footprint: 1.1, mochi: true, scale: MS, parts: { feet: feetM } };
  }

  // ---------- custom characters from a spec ----------
  function buildCustom(spec) {
    const m = measure(spec.parts);
    const k = 2.1 / m.height;
    const holder = new THREE.Group();
    const { group } = buildParts(spec.parts);
    group.position.y = -m.minY;
    holder.add(group);
    const head = spec.parts[spec.head];
    const center = [head.p[0], head.p[1] - m.minY, head.p[2]];
    const face = new Face({ center, radii: head.s, eyeColor: spec.eye, mouth: spec.mouth, eyeScale: 1.35 });
    holder.add(face.group);
    const headAnchor = new THREE.Group();
    headAnchor.position.set(...center);
    headAnchor.scale.setScalar(Math.min(head.s[0], head.s[1], head.s[2]) * 1.0 + 0.0);
    holder.add(headAnchor);
    holder.scale.setScalar(k);
    holder.rotation.y = spec.yaw || 0;
    return { root: holder, face, headAnchor, arms: [], footprint: Math.max(0.8, m.radius * k * 1.1), mochi: false };
  }

  // ---------- the room around the pet ----------
  let room = "full"; // "full" = decorated room, "plain" = open space
  let world = null, worldId = null, baseLight = null;
  function applyLights() {
    if (!rig) return;
    const e = world && room === "full" ? world.env : null;
    hemi.color.set(e?.hemi ?? rig.hemi ?? 0xfff4f8);
    hemi.groundColor.set(e?.ground ?? rig.ground ?? 0xffa9c2);
    hemi.intensity = e?.hemiI ?? 1.6;
    key.color.set(e?.key ?? rig.key ?? 0xffffff);
    key.intensity = e?.keyI ?? 2.4;
  }
  function syncWorld() {
    const want = room === "full" ? worldId : null;
    if (world && (!want || world.id !== want)) { scene.remove(world.group); world.dispose?.(); world = null; }
    if (want && !world) {
      try { world = createWorld(want); } catch (e) { console.warn("[mochi] world failed", e); world = null; }
      if (world) { world.id = want; scene.add(world.group); world.layout(camera.aspect); world.calm = reduce; world.setTime(document.body.dataset.time || "day"); }
    }
    const on = !!world;
    Object.assign(camTo, on ? CAM_ROOM : CAM_PLAIN);
    if (reduce || !rig) { Object.assign(camNow, camTo); setCam(); }
    document.body.dataset.room = on ? "full" : "plain";
    document.body.dataset.worldkind = on && INDOOR.has(want) ? "indoor" : "outdoor";
    applyLights();
    startLoop();
  }
  function setRoom(r) { room = r === "plain" ? "plain" : "full"; syncWorld(); }
  function setWorldTime(n) { world?.setTime(n || "day"); applyLights(); }

  function install(next, name) {
    disposeRig();
    rig = next;
    actor.add(rig.root);
    characterName = name;
    applyLights();
    canvas.setAttribute("aria-label", rig.label || `${name}, a little friend`);
    const mood = prevMood;
    rig.face.setMood(mood);
    applyAccessory();
    loadTried();
    const f = rig.footprint * 2.4;
    shadow.scale.set(f, f, 1);
  }

  let prevMood = "idle";
  function applyAccessory() {
    if (accessory?.parent) accessory.parent.remove(accessory);
    accessory?.traverse((o) => o.geometry?.dispose());
    accessory = null;
    if (!accessoryId || !rig) return;
    accessory = makeAccessory(accessoryId);
    const adj = rig.accessory;
    if (adj) { accessory.position.add(new THREE.Vector3(...adj.pos)); accessory.scale.setScalar(adj.scale); accessory.rotation.x += adj.rot[0]; accessory.rotation.z += adj.rot[2]; }
    rig.headAnchor.add(accessory);
  }

  function setCharacter(spec) {
    petId = "mochi";
    petId = "mochi"; worldId = "mochi"; syncWorld();
    if (!spec) install(buildMochi(), "Mochi");
    else install(buildCustom(spec), spec.name);
  }
  // choose one of the built-in friends: "mochi", "bun", "mimi", "boo"
  function setPet(id, name) {
    const build = PET_BUILDERS[id];
    if (!build) { setCharacter(null); return; }
    petId = id;
    worldId = id; syncWorld();
    const m = new THREE.Vector3();
    install(build({ emitFx: (kind, n) => particles.emit(kind, m.set(0, 0.4, 0.9), n, { spread: 0.9, up: 1.7, size: 0.28 }) }), name || id);
    startLoop();
  }

  // ---------- state ----------
  let mood = "idle";
  let sleepTimer = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let pokes = 0, pokeAt = 0, pokeReset = 0;
  let sq = 0, sv = 0, jump = 0, jv = 0, wiggle = 0, talking = false, listening = 0, listenTarget = 0;
  let paused = false, busyMode = false, hiddenTab = false, rafId = 0;
  let reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let M = reduce ? 0.3 : 1;
  let launchIn = 0, launchQ = 0, prevJump = 0;
  const foods = [];

  function setMood(next) {
    mood = next;
    prevMood = next;
    root.classList.toggle("thinking", next === "thinking");
    root.classList.toggle("sleepy", next === "sleepy");
    rig?.face.setMood(next);
  }
  const fx = {
    hop: (v) => { jv += v * M; },
    squash: (v) => { sv += v * M; },
    emit: (kind, pos, n, o) => { if (M > 0.5 || kind === "heart") particles.emit(kind, pos, n, o); },
    at: (x, y, z) => new THREE.Vector3(x, y, z),
    later: (sec, fn) => setTimeout(() => { if (rig) fn(); }, sec * 1000),
  };
  let mochiTrickT = -1, mochiWave = 0, spinY = 0;
  function trick() {
    world?.react?.({ mimi: "pounce", boo: "boo", bun: "hop", mochi: "squish" }[petId] || "trick");
    wake();
    if (!rig) return;
    if (rig.trick) { const d = rig.trick(fx); if (d) { setMood("happy"); clearTimeout(pokeReset); pokeReset = setTimeout(() => mood === "happy" && setMood("idle"), d * 1000 + 600); } startLoop(); return; }
    if (mochiTrickT >= 0) return;
    // Mochi: super squish, a spinning jump, sparkles
    mochiTrickT = 0;
    setMood("happy");
    sv -= 1.6 * M;
    fx.later(0.4, () => { jv += 3.1 * M; wiggle = M; fx.emit("spark", fx.at(0, 1.2, 1), 5, { spread: 1, up: 1.3 }); });
    fx.later(1.1, () => { sv -= 1.2 * M; wiggle = M; fx.emit("heart", fx.at(0, 1.9, 0.8), 2); });
    clearTimeout(pokeReset); pokeReset = setTimeout(() => mood === "happy" && setMood("idle"), 2200);
    startLoop();
  }
  function bounce() {
    sv -= 1.3 * M;
    if (reduce) { jv += 2.4 * M; sv += 0.7 * M; wiggle = M; return; }
    launchQ++;
    if (launchIn <= 0) launchIn = 0.09; // a tiny crouch before the hop
  }
  function wake() {
    clearTimeout(sleepTimer);
    if (mood === "sleepy") setMood("idle");
    sleepTimer = setTimeout(() => setMood("sleepy"), 90_000);
  }

  window.addEventListener("pointermove", (e) => {
    if (mood === "sleepy") return;
    const r = canvas.getBoundingClientRect();
    look.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 260));
    look.ty = Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height * 0.45)) / 260));
    wake();
  });
  
  // ---------- play: tap, drag, tickle and pat ----------
  const _v = new THREE.Vector3();
  const toScreen = (obj) => {
    obj.getWorldPosition(_v); _v.project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((_v.x + 1) / 2) * r.width, y: r.top + ((1 - _v.y) / 2) * r.height };
  };
  const unitPx = () => canvas.getBoundingClientRect().height / 3.74;
  let offer = null;
  let pull = 0, pullV = 0, pullTarget = 0, held = false, lean = 0, leanTarget = 0, playRoll = 0;
  const holdHands = [-1, -1];
  const autoHands = [null, null]; // { t, dur, k(p) }
  let giggleT = 0, giggleHeart = 0, danceT = 0, danceBeat = 0, hugT = 0, peekT = 0, patting = false, patHeart = 0;
  const eyeBoops = [];
  const kicks = { ear: [0, 0], tail: 0, foot: [0, 0] };
  let lastNose = 0;

  function geometryZones() {
    const f = rig.face;
    const R = f.u * rig.root.scale.x * unitPx();
    const eyes = f.eyes.map((e) => toScreen(e.eye));
    const E = { x: (eyes[0].x + eyes[1].x) / 2, y: (eyes[0].y + eyes[1].y) / 2 };
    const Mo = toScreen(f.open);
    return { R, eyes, E, Mo };
  }
  function handsScreen() { return (rig.hands || (rig.mochi ? rig.arms.map(({ arm, side }) => ({ node: arm, side })) : [])).map((h) => ({ ...toScreen(h.node), side: h.side })); }
  // ---- one list of zone shapes drives hit-testing, hover outline, keyboard focus and idle hints
  const MINR = 22; // 44 px target on phones
  const worldZones = []; // other modules (the world specialist) can add tappable things: { id, label, get(): {x,y,r}|null, tap() }
  const _w = new THREE.Vector3();
  const partScreen = (node, l) => { _w.set(l?.[0] || 0, l?.[1] || 0, l?.[2] || 0); node.localToWorld(_w); _w.project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + ((_w.x + 1) / 2) * r.width, y: r.top + ((1 - _w.y) / 2) * r.height }; };
  function zoneShapes() {
    if (!rig) return [];
    const { R, eyes, E, Mo } = geometryZones();
    const Z = [], add = (z, label, cx, cy, r, extra = {}) => Z.push({ z, label, cx, cy, rx: Math.max(r, MINR), ry: Math.max(r, MINR), ...extra });
    for (const w of worldZones) { const g = w.get(); if (g) add("world", w.label, g.x, g.y, g.r || 26, { id: w.id, w }); }
    eyes.forEach((e, i) => add("eye", i ? "Boop right eye" : "Boop left eye", e.x, e.y, R * 0.36, { i }));
    handsScreen().forEach((h, i) => add("hand", "Wave", h.x, h.y, R * 0.42, { i, side: h.side, sy: h.y }));
    const P = rig.parts || {};
    (P.ears || []).forEach((e, i) => { const c = partScreen(e.node, e.l); add("ear", "Flick ear", c.x, c.y, R * 0.4, { i }); });
    if (P.tail && P.tailVisible) { const c = partScreen(P.tail[P.tail.length - 1]); add("tail", "Wag tail", c.x, c.y, R * 0.42); }
    const coarse = R < 62; // phones: the face is under 100 px wide, so nose+mouth become one target and the cheeks go away
    const N = { x: E.x, y: E.y + (Mo.y - E.y) * (coarse ? 0.55 : 0.38) };
    add("nose", "Boop nose", N.x, N.y, R * 0.26);
    if (!coarse) add("mouth", "Hold for bubbles", Mo.x, Mo.y + R * 0.04, R * 0.24);
    if (!coarse) for (const s of [-1, 1]) add("cheek", "Squish cheek", E.x + s * R * 0.88, E.y + (Mo.y - E.y) * 0.85, R * 0.22, { i: s });
    (P.feet || []).forEach((f, i) => { const c = partScreen(f); add("foot", rig.mochi || P.hem ? "Wiggle foot" : "Wiggle foot", c.x, c.y, R * 0.4, { i }); });
    Z.push({ z: "head", label: "Pet head", cx: E.x, cy: E.y - R * 1.0, rx: R * 1.0, ry: R * 0.5 });
    Z.push({ z: "belly", label: "Tickle tummy", cx: E.x, cy: Mo.y + R * (rig.mochi ? 1.0 : 1.05), rx: R * 0.9, ry: R * 0.6 });
    return Z;
  }
  function zoneAt(x, y) {
    if (!rig) return { z: "none" };
    const Z = zoneShapes();
    // overlapping zones (small phones): the one whose centre is nearest, in units of its own radius, wins
    let best = null, bd = 1.0001;
    for (const s of Z) { if (s.z === "head" || s.z === "belly") continue; const d = Math.hypot((x - s.cx) / s.rx, (y - s.cy) / s.ry); if (d < bd) { bd = d; best = s; } }
    if (best) return { ...best };
    const { R, E, Mo } = geometryZones();
    if (y < E.y - R * 0.3 && Math.abs(x - E.x) < R * 1.1) return { ...Z.find((s) => s.z === "head") };
    if (y > Mo.y + R * (rig.mochi ? 0.3 : 0.6) && Math.abs(x - E.x) < R * 1.3) return { ...Z.find((s) => s.z === "belly") };
    if (Math.abs(x - E.x) < R * 1.5 && y > E.y - R * 1.6 && y < E.y + R * 3) return { z: "body", label: "Hold for a hug", cx: E.x, cy: E.y + R * 0.9, rx: R * 1.3, ry: R * 1.5 };
    return { z: "none" };
  }

  function applyKicks(t, dt) {
    const P = rig.parts; if (!P) return;
    const d = dt * 1.5, k = (v) => Math.max(0, v - d);
    (P.ears || []).forEach((e, i) => { const v = kicks.ear[i]; if (v > 0) { e.node.rotation.z += Math.sin(t * 34) * 0.5 * v * M; e.node.rotation.x += -0.3 * v * M; kicks.ear[i] = k(v); } });
    if (kicks.tail > 0 && P.tail) { const v = Math.min(1, kicks.tail); P.tail.forEach((j, i) => { if (P.tail.length > 1) j.rotation.y += Math.sin(t * 24 - i * 0.7) * 0.7 * v * (0.5 + i * 0.35) * M; else j.rotation.z += Math.sin(t * 24) * 0.7 * v * M; }); kicks.tail = Math.max(0, kicks.tail - dt); }
    (P.feet || []).forEach((f, i) => { const v = kicks.foot[i]; const s0 = f.userData.s0 || (f.userData.s0 = f.scale.clone()); if (v > 0) { const w = Math.sin(t * 30 + i * 3.1) * v; f.rotation.x = w * 0.7 * M; f.scale.set(s0.x * (1 + 0.18 * Math.abs(w)), s0.y * (1 + 0.18 * Math.abs(w)), s0.z); kicks.foot[i] = k(v); } else { f.scale.copy(s0); f.rotation.x = 0; } });
  }
  const hands = () => rig.hands || (rig.mochi ? rig.arms.map(({ arm, side }) => ({ node: arm, side, apply: (k) => (arm.rotation.z = -side * (0.5 + 1.6 * k)) })) : []);
  const emitAt = (kind, n, o, dy = 1.4) => particles.emit(kind, new THREE.Vector3(0, dy, 0.9), n, o);
  const mark = (kind) => { onPlay?.(kind); world?.react?.(kind); markTried(kind); };
  const calmMood = (ms = 1400) => { clearTimeout(pokeReset); pokeReset = setTimeout(() => { if (mood === "happy" || mood === "curious") setMood("idle"); }, ms); };
  const auto = (i, dur, fn) => { autoHands[i] = { t: 0, dur, k: fn }; };
  const waveBack = (i) => { auto(i, 1.8, (p, t) => Math.min(1, 0.7 + Math.sin(t * 14) * 0.3) * Math.min(1, p * 8, (1 - p) * 8)); setMood("happy"); calmMood(2000); emitAt("heart", 2, { spread: 0.6 }); mark("wave"); };

  const act = {
    eye(i = Math.random() < 0.5 ? 0 : 1) {
      if (!rig) return;
      rig.face.squint(i, 0.9); sv -= 0.5 * M; wiggle = Math.max(wiggle, 0.4 * M);
      setMood("curious"); calmMood(1500);
      const now = performance.now(); eyeBoops.push(now); while (eyeBoops.length && now - eyeBoops[0] > 5000) eyeBoops.shift();
      mark("eye");
      if (eyeBoops.length >= 3) { eyeBoops.length = 0; act.peekaboo(); }
    },
    nose() {
      if (!rig) return;
      rig.face.cross(0.9); rig.poke?.("nose"); sv += 0.6 * M; jv += 0.5 * M;
      setMood("curious"); calmMood(1300);
      const now = performance.now();
      if (now - lastNose < 900) { lastNose = 0; emitAt("spark", 6, { spread: 1.3, up: 1.2 }, 1.1); jv += 1.4 * M; rig.face.squintBoth(0.5); mark("sneeze"); } else { lastNose = now; mark("nose"); }
    },
    cheek(i = 1) { sv -= 0.9 * M; wiggle = Math.max(wiggle, 0.6 * M); rig.face.squintBoth(0.5); setMood("happy"); calmMood(1300); emitAt("heart", 1, { spread: 0.4 }, 1.3); mark("squish"); },
    mouth() { rig.face.setViseme("oh"); setTimeout(() => rig.face.setViseme("closed"), 600); sv += 0.5 * M; setMood("curious"); calmMood(900); mark("mouth"); },
    ear(i = 0) { kicks.ear[i] = 1; setMood("curious"); calmMood(1200); mark("ear"); },
    tail() { kicks.tail = 1.4; setMood("happy"); calmMood(1600); mark("tail"); },
    foot(i = 0) { kicks.foot[i] = 1; jv += 0.7 * M; mark("feet"); },
    highfive() { auto(0, 1.2, (p) => Math.min(1, p * 6) * (1 - p)); auto(1, 1.2, (p) => Math.min(1, p * 6) * (1 - p)); jv += 2 * M; wiggle = M; setMood("happy"); calmMood(1800); emitAt("spark", 6, { spread: 1.2, up: 1 }); mark("highfive"); },
    thought() { jv += 1.1 * M; wiggle = Math.max(wiggle, 0.5 * M); emitAt("spark", 5, { spread: 1, up: 1.1 }, 2.0); setMood("happy"); calmMood(1200); mark("thoughtpop"); },
    tickle() { giggleT = 1.5; giggleHeart = 0; setMood("happy"); calmMood(2200); mark("tickle"); },
    pat() { patting = true; setMood("happy"); mark("pat"); clearTimeout(act._patEnd); act._patEnd = setTimeout(() => { patting = false; calmMood(400); }, 2200); },
    stretch() { pullTarget = 0.8; held = true; mark("stretch"); setTimeout(() => { held = false; pullTarget = 0; jv += 1.1 * M; wiggle = M; mark("boing"); }, 450); },
    wave() { waveBack(1); },
    hug() { hugT = 1.6; holdHands[0] = holdHands[1] = 0.85; sv -= 0.8 * M; setMood("happy"); calmMood(2200); emitAt("heart", 4, { spread: 0.9 }); mark("hug"); setTimeout(() => { holdHands[0] = holdHands[1] = -1; }, 1600); },
    dance() { danceT = 5; danceBeat = 0; setMood("happy"); calmMood(5400); mark("dance"); },
    peekaboo() {
      peekT = 1.7; holdHands[0] = holdHands[1] = 0.95; rig?.face.squintBoth(1.6);
      mark("peekaboo");
      setTimeout(() => { holdHands[0] = holdHands[1] = -1; setMood("happy"); calmMood(1800); jv += 2.2 * M; wiggle = M; emitAt("spark", 5, { spread: 1.1 }); mark("peekaboo-end"); }, 1700);
    },
    bubbles() { let n = 0; const id = setInterval(() => { emitAt("bubble", 1, { spread: 0.5, up: 0.7, size: 0.4, life: 2.2, gravity: -0.6 }, 1.1); onPlay?.("pop"); if (++n >= 6) clearInterval(id); }, 260); setMood("happy"); calmMood(2200); mark("bubbles"); },
    trick() { trick(); mark("trick"); },
  };
  function play(kind) { wake(); startLoop(); (act[kind] || act.trick)(); }

  let g = null; // the finger that is down right now
  const SUPPRESS = { until: 0 };
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    if (!rig || e.button > 0) return;
    wake();
    const z = zoneAt(e.clientX, e.clientY);
    g = { id: e.pointerId, z, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: 0, revs: 0, dirX: 0, runX: 0, lastRev: 0, kDir: 0, kLast: 0, waves: 0, stroke: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (z.z === "hand") { const k = 0.2; holdHands[z.i] = k; }
    if (["body", "belly", "mouth"].includes(z.z) || (z.z === "nose" && geometryZones().R < 62)) {
      ring.show(z, "charge");
      g.lp = setTimeout(() => { if (g && g.moved < 8 && !g.done) { g.done = "long"; ring.hide(); if (z.z === "mouth" || z.z === "nose") act.bubbles(); else act.hug(); } }, 550);
    }
    startLoop();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!g && e.pointerType === "mouse") ring.hover(e.clientX, e.clientY);
    if (!g || e.pointerId !== g.id || !rig) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    g.x = e.clientX; g.y = e.clientY;
    g.moved += Math.hypot(dx, dy);
    if (g.moved >= 8 && g.lp) { clearTimeout(g.lp); g.lp = 0; ring.hide(); }
    const R = geometryZones().R, zn = g.z.z;
    if (zn === "hand") {
      const k = Math.max(0, Math.min(1, (g.z.sy - e.clientY) / R + 0.25));
      if (Math.abs(k - g.kLast) > 0.04) { const d = Math.sign(k - g.kLast); if (d && d !== g.kDir) { g.kDir = d; if (++g.waves >= 5) { g.waves = 0; waveBack(1 - g.z.i); } } }
      g.kLast = k; holdHands[g.z.i] = k;
    } else if (["body", "none", "mouth", "cheek", "foot", "ear", "tail", "nose"].includes(zn) || (zn === "head" && Math.abs(e.clientY - g.y0) > Math.abs(e.clientX - g.x0) && g.moved > 14)) {
      if (g.moved > 8) { held = true; pullTarget = Math.max(-0.4, Math.min(0.8, (g.y0 - e.clientY) / (R * 1.3))); leanTarget = Math.max(-0.3, Math.min(0.3, (e.clientX - g.x0) / (R * 3))); if (!g.pulled) { g.pulled = true; mark("stretch"); setMood("curious"); } }
    } else if (zn === "belly") {
      if (Math.abs(dx) > 2) { const d = Math.sign(dx); if (d !== g.dirX) { if (g.runX > 10 && performance.now() - g.lastRev < 400) g.revs++; else if (g.runX <= 10) g.revs = Math.max(0, g.revs - 1); g.dirX = d; g.runX = 0; g.lastRev = performance.now(); } g.runX += Math.abs(dx); }
      if (g.revs >= 4 && giggleT <= 0) { g.revs = 0; act.tickle(); }
    } else if (zn === "head") {
      g.stroke += Math.abs(dx);
      leanTarget = Math.max(-0.25, Math.min(0.25, (e.clientX - g.x0) / (R * 4)));
      if (g.stroke > R * 0.9 && !patting) act.pat();
    }
  });
  let lastTap = { key: "", t: 0 };
  const end = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const gg = g; g = null; clearTimeout(gg.lp); ring.hide();
    const dt = performance.now() - gg.t0;
    leanTarget = 0;
    if (held && (gg.pulled)) { held = false; const amt = Math.abs(pullTarget); pullTarget = 0; jv += Math.min(1.6, amt * 2.2) * M; wiggle = M; sv += pull * 2; mark("boing"); calmMood(1000); }
    if (gg.z.z === "hand") { holdHands[gg.z.i] = -1; }
    if (gg.done === "long") return;
    if (gg.moved < 8 && dt < 500) {
      const z = gg.z, now = performance.now();
      const key = z.z + (z.i ?? ""), dbl = lastTap.key === key && now - lastTap.t < 380;
      lastTap = { key, t: now };
      tap(z, dbl);
    }
  };
  // what a quick tap does in each zone (also used by the keyboard)
  function tap(z, dbl = false) {
    const zn = z.z;
    if (zn === "world") z.w.tap();
    else if (zn === "eye") act.eye(z.i);
    else if (zn === "nose") act.nose();
    else if (zn === "mouth") act.mouth();
    else if (zn === "cheek") act.cheek(z.i);
    else if (zn === "ear") act.ear(z.i);
    else if (zn === "tail") act.tail();
    else if (zn === "foot") act.foot(z.i);
    else if (zn === "hand") (dbl ? act.highfive() : waveBack(z.i));
    else if (zn === "belly") act.tickle();
    else if (zn === "head") { act.pat(); onPoke?.(); }
    else if (dbl && zn === "body") act.trick();
    else {
      const now = performance.now();
      pokes = now - pokeAt < 1500 ? pokes + 1 : 1; pokeAt = now;
      bounce();
      clearTimeout(pokeReset);
      if (pokes >= 5) { pokes = 0; trick(); }
      else { setMood(pokes === 3 ? "curious" : "happy"); calmMood(1200); }
      onPoke?.();
    }
  }
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  // ---------- discoverability: hover outline, idle hints, "things to try", keyboard ----------
  const el = (tag, cls, parent = root) => { const n = document.createElement(tag); n.className = cls; parent.append(n); return n; };
  const ringEl = el("div", "zr"); ringEl.setAttribute("aria-hidden", "true");
  const ringLab = el("span", "zr-lab", ringEl);
  const live = el("div", "sr-only-live"); live.setAttribute("aria-live", "polite"); live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)";
  const chip = el("div", "try-chip"); chip.setAttribute("role", "status");
  let ringZone = "", hoverRaf = 0, hoverXY = null, hintTimer = 0;
  const ring = {
    show(z, mode = "", ms = 0) {
      if (mode !== "kb") return this.hide(); // the ring only appears for keyboard users
      if (!z || z.z === "none") return this.hide();
      const r = root.getBoundingClientRect();
      ringEl.style.cssText = `left:${z.cx - r.left}px;top:${z.cy - r.top}px;width:${z.rx * 2}px;height:${z.ry * 2}px`;
      ringLab.textContent = z.label || "";
      ringEl.className = "zr on " + mode;
      ringZone = z.z + (z.i ?? "");
      if (ms) { clearTimeout(this.t); this.t = setTimeout(() => this.hide(), ms); }
    },
    hide() { ringEl.className = "zr"; ringZone = ""; },
    hover(x, y) {
      hoverXY = [x, y];
      if (hoverRaf) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0; if (!rig || g) return;
        const z = zoneAt(...hoverXY);
        canvas.style.cursor = z.z === "none" ? "default" : z.z === "body" ? "grab" : "pointer";
        if (z.z === "none") return this.hide();
        const key = z.z + (z.i ?? "");
        if (key !== ringZone || !ringEl.classList.contains("hover")) this.show(z, "hover");
      });
    },
  };
  canvas.addEventListener("pointerleave", () => { if (!g) ring.hide(); });
  // progress: every zone she has a reaction for, per friend (kept per viewer in localStorage)
  const TRY_MAP = { eye: "eye", nose: "nose", sneeze: "nose", squish: "cheek", pat: "head", tickle: "belly", wave: "hand", highfive: "hand", feet: "foot", ear: "ear", tail: "tail", hug: "body", stretch: "pull", boing: "pull", trick: "trick", bubbles: "mouth", mouth: "mouth", thoughtpop: "thought" };
  const tryList = () => [...new Set(zoneShapes().map((z) => z.z).filter((z) => z !== "world" && z !== "none")), "pull", "body"];
  const triedKey = () => "mochi.tried." + petId;
  let tried = new Set();
  const loadTried = () => { try { tried = new Set(JSON.parse(localStorage.getItem(triedKey()) || "[]")); } catch { tried = new Set(); } renderChip(); };
  function renderChip() {
    const list = tryList(), n = list.filter((k) => tried.has(k)).length;
    chip.textContent = n >= list.length ? "\u2605 all found!" : `\u2726 ${n}/${list.length}`;
    chip.setAttribute("aria-label", `Things to try: ${n} of ${list.length} found`);
    chip.classList.toggle("done", n >= list.length);
  }
  function markTried(kind) {
    const k = TRY_MAP[kind]; if (!k || tried.has(k) || !rig) return;
    tried.add(k); try { localStorage.setItem(triedKey(), JSON.stringify([...tried])); } catch { /* ignore */ }
    renderChip(); chip.classList.remove("pop"); void chip.offsetWidth; chip.classList.add("pop");
    const list = tryList();
    if (list.every((x) => tried.has(x))) onPlay?.("tryall");
  }
  // idle sparkle on a zone she has not tried yet: at most one every 9 s while nobody touches her
  let lastTouch = performance.now(), hints = 0;
  window.addEventListener("pointerdown", () => { lastTouch = performance.now(); }, true);
  // (rings are gone, so the idle hint is off: no timer is scheduled, it only woke the page every 3 s to return)
  const idleHint = () => {
    if (!rig || paused || hiddenTab || g || mood === "sleepy" || performance.now() - lastTouch < 7000 || hints > 6) return;
    const Z = zoneShapes(); const untried = Z.filter((s) => { const k = { eye: "eye", nose: "nose", mouth: "mouth", cheek: "cheek", head: "head", belly: "belly", hand: "hand", foot: "foot", ear: "ear", tail: "tail" }[s.z]; return k && !tried.has(k); });
    if (!untried.length) return;
    const z = untried[Math.floor(Math.random() * untried.length)];
    hints++; lastTouch = performance.now();
    ring.show(z, reduce ? "hint calm" : "hint", 2200);
    if (!reduce) particles.emit("spark", _v.set(0, 1.2, 0.9), 2, { spread: 0.5, up: 0.6 });
  };
  // keyboard: Tab to the stage, arrows to walk the list of spots, Enter to touch, Shift+Enter for hold actions
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  let kbI = -1;
  const kbZones = () => { const Z = zoneShapes().filter((s) => s.z !== "none"); const { E, R } = geometryZones(); Z.push({ z: "body", label: "Hold for a hug", cx: E.x, cy: E.y + R * 0.9, rx: R * 1.3, ry: R * 1.5 }); return Z; };
  canvas.addEventListener("focus", () => { kbI = -1; live.textContent = "Use arrow keys to choose a spot on me, Enter to touch it."; });
  canvas.addEventListener("blur", () => ring.hide());
  canvas.addEventListener("keydown", (e) => {
    if (!rig) return;
    const Z = kbZones(); if (!Z.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") kbI = (kbI + 1) % Z.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") kbI = (kbI - 1 + Z.length) % Z.length;
    else if ((e.key === "Enter" || e.key === " ") && kbI >= 0) {
      const z = Z[kbI]; wake(); startLoop();
      if (e.shiftKey) { if (z.z === "mouth") act.bubbles(); else if (z.z === "body" || z.z === "belly") act.hug(); else tap(z, true); } else tap(z);
      live.textContent = z.label; e.preventDefault(); return;
    } else return;
    e.preventDefault();
    ring.show(Z[kbI], "kb"); live.textContent = Z[kbI].label + (kbI === Z.length - 1 ? "" : "");
  });
  canvas.setAttribute("aria-label", "Your friend. Arrow keys choose a spot to touch, Enter touches it, Shift plus Enter for a hold.");

  let pixel = false, pixelK = 1;
  // Pixel style is defined by the PET's on-screen size, not the container: the pet is
  // about 55% of the canvas height, and we want it ~PIX_ART art-pixels tall at any size.
  const PIX_ART = 96, PIX_MIN_DEV = 2, PIX_MAX = 8; // min 2 device px per art pixel
  function pixelScale(h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const raw = Math.min(PIX_MAX, (h * 0.55) / PIX_ART);
    // integer number of DEVICE pixels per art pixel, so every pixel is the same size
    return Math.max(PIX_MIN_DEV, Math.round(raw * dpr)) / dpr;
  }
  function resize() {
    const w = Math.max(120, root.clientWidth || 260);
    const h = Math.max(120, root.clientHeight || 240);
    renderer.setPixelRatio(pixel || busyMode ? 1 : basePR);
    if (pixel) {
      const k = pixelK = pixelScale(h);
      const iw = Math.ceil(w / k), ih = Math.ceil(h / k);
      renderer.setSize(iw, ih, false);
      root.style.overflow = "hidden";
      canvas.style.imageRendering = "pixelated";
      canvas.style.width = iw * k + "px";
      canvas.style.height = ih * k + "px";
      canvas.style.marginLeft = (w - iw * k) / 2 + "px";
      canvas.style.marginTop = (h - ih * k) / 2 + "px";
      camera.aspect = iw / ih;
    } else {
      pixelK = 1;
      renderer.setSize(w, h, false);
      root.style.overflow = "";
      canvas.style.imageRendering = "auto";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.marginLeft = canvas.style.marginTop = "";
      camera.aspect = w / h;
    }
    world?.layout(camera.aspect);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);
  resize();

  // food drops in from the upper right (inside the picture), Mochi looks at it, then chews
  function feedFood(spec) {
    return new Promise((resolve) => {
      const { group } = buildParts(spec.parts);
      const m = measure(spec.parts);
      const k = 0.62 / Math.max(m.height, m.radius * 2);
      const holder = new THREE.Group();
      group.position.y = -(m.minY + m.maxY) / 2;
      holder.add(group);
      holder.scale.setScalar(0.001);
      holder.position.set(1.35, 2.7, 1.0);
      scene.add(holder);
      foods.push({ obj: holder, t: 0, k, resolve, chew: 0, eating: false });
      setMood("curious");
      wake();
      startLoop();
    });
  }

  document.addEventListener("visibilitychange", () => {
    hiddenTab = document.hidden;
    if (hiddenTab) stopLoop(); else startLoop();
  });
  // kawaii snack sprites: fly in, get bitten three times, then are gone
  const snacks = [];
  async function feedSnack(key, { onBite } = {}) {
    let frames;
    try { frames = await snackFrames(key); } catch { return; }
    const tex = frames.map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
    return new Promise((resolve) => {
      const mat = new THREE.SpriteMaterial({ map: tex[0], transparent: true, depthTest: false, depthWrite: false });
      const spr = new THREE.Sprite(mat);
      spr.renderOrder = 60;
      spr.scale.setScalar(0.001);
      spr.position.set(1.35, 2.7, 1.0);
      scene.add(spr);
      snacks.push({ spr, mat, tex, t: 0, bite: 0, resolve, onBite, eating: false });
      setMood("curious");
      wake();
      startLoop();
    });
  }

  let mochiNext = 6 + Math.random() * 6;
  const ease01 = (p) => p * p * (3 - 2 * p);
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();

  function frame(dt, t) {
    if (Math.abs(camNow.z - camTo.z) + Math.abs(camNow.y - camTo.y) + Math.abs(camNow.look - camTo.look) > 0.002) {
      const k = Math.min(1, dt * 5);
      camNow.y += (camTo.y - camNow.y) * k; camNow.z += (camTo.z - camNow.z) * k; camNow.look += (camTo.look - camNow.look) * k;
      setCam();
    }
    if (world) world.update(dt, t);
    if (!rig) return;
    const face = rig.face;
    // squash and stretch springs
    const breathe = reduce ? 0 : Math.sin(t * (mood === "sleepy" ? 1.2 : 2.2)) * (mood === "sleepy" ? 0.012 : 0.022);
    const target = breathe + (mood === "thinking" ? Math.sin(t * 6) * 0.012 : 0);
    sv += (-95 * (sq - target) - 9 * sv) * dt;
    sq += sv * dt;
    if (launchIn > 0 && (launchIn -= dt) <= 0) { jv += 2.4 * M * Math.min(1.6, launchQ); sv += 0.7 * M; wiggle = M; launchQ = 0; }
    jv += (-70 * jump - 7 * jv) * dt;
    jump += jv * dt;
    if (prevJump > 0.02 && jump <= 0.02 && jv < 0) { sv -= Math.min(1.4, -jv * 0.35) * M; wiggle = Math.max(wiggle, 0.5 * M); }
    prevJump = jump;
    wiggle = Math.max(0, wiggle - dt * 0.9);
    if (mood === "eating") sv += Math.sin(t * 20) * 0.3 * M;
    if (talking) sv += Math.sin(t * 13) * 0.12 * M;

    // play: stretch spring, giggles, dance, pats
    if (held) { pull += (pullTarget - pull) * Math.min(1, dt * 14); pullV = 0; }
    else { pullV += (-95 * pull - 8 * pullV) * dt; pull += pullV * dt; }
    lean += (leanTarget - lean) * Math.min(1, dt * 10);
    playRoll = 0;
    if (giggleT > 0) { giggleT -= dt; sv += Math.sin(t * 34) * 0.2 * M; playRoll += Math.sin(t * 22) * 0.07 * M; if ((giggleHeart -= dt) <= 0) { giggleHeart = 0.35; emitAt("heart", 1, { spread: 0.7 }, 1.9); } }
    if (danceT > 0) { danceT -= dt; playRoll += Math.sin(t * 6.5) * 0.1 * M; if ((danceBeat -= dt) <= 0) { danceBeat = 0.46; jv += 0.8 * M; sv -= 0.3 * M; onPlay?.("beat"); if (Math.random() < 0.5) emitAt("note", 1, { spread: 0.8 }, 2.0); } holdHands[0] = holdHands[1] = 0.5 + Math.sin(t * 6.5) * 0.4; if (danceT <= 0) holdHands[0] = holdHands[1] = -1; }
    if (patting && (patHeart -= dt) <= 0) { patHeart = 0.9; emitAt("heart", 1, { spread: 0.5 }, 2.1); onPlay?.("purr"); }
    const sy = 1 + sq + Math.max(0, jump) * 0.12 + pull;
    const sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    const lift = Math.max(0, jump) * 0.5;
    actor.scale.set(sxz, sy, sxz);
    actor.position.y = FLOOR + lift;

    // jelly wobble on the blob
    if (rig.mochi) {
      const jelly = wiggle * 0.025 * M + (mood === "thinking" ? 0.01 : 0);
      const pos = rig.geo.attributes.position;
      if (jelly > 0.0008 || rig.jellyOn) {
        const arr = pos.array, rest = rig.rest;
        for (let i = 0; i < arr.length; i += 3) {
          const w = jelly > 0.0008 ? Math.sin(t * 7 + rest[i + 1] * 5) * jelly + Math.sin(t * 5.3 + rest[i] * 4) * jelly * 0.7 : 0;
          arr[i] = rest[i] * (1 + w);
          arr[i + 1] = rest[i + 1];
          arr[i + 2] = rest[i + 2] * (1 + w);
        }
        pos.needsUpdate = true;
        if ((frameNo++ & 1) === 0) rig.geo.computeVertexNormals();
        rig.jellyOn = jelly > 0.0008;
      }
      for (const { arm, side } of rig.arms) {
        const wave = mood === "happy" || mood === "eating" ? Math.sin(t * 9 + side) * 0.5 - 0.9 : Math.sin(t * 1.6 + side) * 0.06 - 0.5;
        arm.rotation.z = -side * (0.5 - wave * 0.6) * 1.0;
        if (side > 0 && listening > 0.01) arm.rotation.z += listening * -0.9 * side; // hand up by the ear
      }
    } else if (!reduce && !rig.update) {
      rig.root.rotation.z = Math.sin(t * 1.7) * 0.015;
    }
    if (rig.mochi) {
      // Mochi: a little wave now and then, and a spin during the trick
      if (mochiTrickT >= 0) { mochiTrickT += dt; const q = (mochiTrickT - 0.4) / 0.75; spinY = q > 0 && q < 1 ? ease01(q) * Math.PI * 2 : 0; if (mochiTrickT > 1.6) { mochiTrickT = -1; spinY = 0; } }
      rig.root.rotation.y = spinY;
      if (mood === "idle" && !talking && listening < 0.2 && M > 0.5) { mochiNext -= dt; if (mochiNext <= 0) { mochiWave = 1.7; mochiNext = 8 + Math.random() * 8; } }
      if (mochiWave > 0) {
        mochiWave -= dt;
        const a = rig.arms[1].arm, b = Math.sin(Math.min(1, mochiWave / 0.3) * Math.PI / 2) * Math.min(1, (1.7 - mochiWave) / 0.3);
        a.rotation.z = -(0.8 + 0.9 * b) + Math.sin(t * 14) * 0.3 * b;
      }
    }
    if (rig.update) rig.update({ mood, talking, listening, M, lookX: look.x, lookY: look.y }, t, dt);
    applyKicks(t, dt);
    // hands the finger holds (or that wave back)
    const hs = hands();
    for (let i = 0; i < hs.length; i++) {
      let k = holdHands[i];
      const a = autoHands[i];
      if (a) { a.t += dt; const p = a.t / a.dur; if (p >= 1) autoHands[i] = null; else if (k < 0) k = a.k(p, a.t); }
      if (k >= 0) hs[i].apply(k);
    }

    if (offer) { // she follows the snack with her eyes
      look.tx = Math.max(-1, Math.min(1, offer.ex / (offer.R * 1.6)));
      look.ty = Math.max(-1, Math.min(1, -offer.ey / (offer.R * 1.2)));
      if (mood === "idle" || mood === "hungry") setMood("curious");
    }
    look.x += (look.tx - look.x) * Math.min(1, dt * 9);
    look.y += (look.ty - look.y) * Math.min(1, dt * 9);
    actor.rotation.y += (look.x * 0.22 - actor.rotation.y) * Math.min(1, dt * 4);
    listening += (listenTarget - listening) * Math.min(1, dt * 7);
    actor.rotation.z = listening * 0.14 + playRoll + lean;
    face.update(dt, t, { lookX: look.x, lookY: look.y, talking });
    particles.update(dt);

    const sc = rig.footprint * 2.4 * (1 - Math.min(0.4, lift * 0.6));
    shadow.scale.set(sc, sc, 1);
    shadow.material.opacity = 1 - Math.min(0.5, lift);

    // food: pop in, arc to the mouth, chew, gulp
    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i];
      f.t += dt;
      face.group.updateWorldMatrix(true, false);
      tmp.copy(face.open.position);
      face.group.localToWorld(tmp);
      const T = 1.15;
      const a = Math.min(1, f.t / T);
      const e = a * a * (3 - 2 * a);
      const sx = 1.35, sy0 = 2.7, sz = 1.0;
      f.obj.position.set(sx + (tmp.x - sx) * e, sy0 + (tmp.y - sy0) * e + Math.sin(a * Math.PI) * 0.45, sz + (tmp.z + 0.1 - sz) * e);
      f.obj.rotation.y += dt * 3;
      if (!f.eating) {
        f.obj.scale.setScalar(f.k * Math.min(1, f.t / 0.25));
        // Mochi watches the snack come in
        look.tx = Math.max(-1, Math.min(1, (f.obj.position.x - tmp.x) * 0.8));
        look.ty = Math.max(-1, Math.min(1, (f.obj.position.y - tmp.y) * 0.5));
        jv += dt * 6; // tiny excited bounce
        if (f.t > T) { f.eating = true; setMood("eating"); sv -= 1.2; }
      } else {
        f.chew += dt;
        const shrink = Math.max(0, 1 - f.chew / 1.2);
        f.obj.scale.setScalar(f.k * shrink);
        if (shrink <= 0) {
          scene.remove(f.obj);
          foods.splice(i, 1);
          jv += 1.6; wiggle = 1; // happy gulp
          f.resolve();
        }
      }
    }

    // snack sprites
    for (let i = snacks.length - 1; i >= 0; i--) {
      const sn = snacks[i];
      sn.t += dt;
      face.group.updateWorldMatrix(true, false);
      tmp.copy(face.open.position);
      face.group.localToWorld(tmp);
      const T = 1.0, SIZE = 1.3;
      if (sn.t < T) {
        const a = sn.t / T, e = a * a * (3 - 2 * a);
        sn.spr.position.set(1.35 + (tmp.x - 1.35) * e, 2.7 + (tmp.y + 0.1 - 2.7) * e + Math.sin(a * Math.PI) * 0.45, 1.0 + (tmp.z + 0.45 - 1.0) * e);
        sn.spr.scale.setScalar(SIZE * Math.min(1, sn.t / 0.22) * (1 - 0.18 * e));
        look.tx = Math.max(-1, Math.min(1, (sn.spr.position.x - tmp.x) * 0.8));
        look.ty = Math.max(-1, Math.min(1, (sn.spr.position.y - tmp.y) * 0.5));
      } else {
        if (!sn.eating) { sn.eating = true; setMood("eating"); }
        const k = sn.t - T;
        while (sn.bite < 3 && k > 0.2 + sn.bite * 0.6) {
          sn.bite++;
          sv -= 0.9; jv += 0.5;
          if (sn.bite < 3) sn.mat.map = sn.tex[sn.bite]; else sn.spr.visible = false;
          sn.onBite?.(sn.bite);
        }
        sn.spr.position.set(tmp.x, tmp.y + 0.08 + Math.sin(k * 14) * 0.015, tmp.z + 0.45);
        sn.spr.scale.setScalar(SIZE * 0.82 * (1 - 0.1 * sn.bite));
        if (sn.bite >= 3 && k > 2.1) {
          scene.remove(sn.spr);
          sn.mat.dispose();
          sn.tex.forEach((t) => t.dispose());
          snacks.splice(i, 1);
          jv += 1.6; wiggle = 1;
          sn.resolve();
        }
      }
    }
  }

  let acc = 0;
  let frameNo = 0;
  function loop() {
    rafId = requestAnimationFrame(loop);
    const rawDt = clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    acc += dt;
    // while the language model works the graphics card is busy, so draw fewer frames
    const idle = !talking && !particles.active && snacks.length === 0 && listening < 0.01 && foods.length === 0 && wiggle < 0.01 && launchIn <= 0 && Math.abs(jv) < 0.01 && Math.abs(sv) < 0.01;
    const minGap = busyMode ? 1 / 24 : (lowPower || idle) ? 1 / 30 : 0;
    if (minGap && acc < minGap - 0.002 && foods.length === 0) return;
    // quality governor: if busy animation runs slowly for a few seconds, draw fewer pixels
    if (!minGap && !document.hidden && rawDt < 0.5) {
      govSum += rawDt; govN++;
      if (govN >= 90) {
        const avg = govSum / govN; govSum = 0; govN = 0;
        if (avg > 0.03 && govLevel < 2) {
          govLevel++;
          basePR = govLevel === 1 ? Math.min(fullPR, 1) : 0.75;
          resize();
        }
      }
    }
    frame(acc, clock.elapsedTime);
    acc = 0;
    renderer.render(scene, camera);
  }
  function startLoop() {
    if (rafId || paused || hiddenTab) return;
    clock.getDelta();
    rafId = requestAnimationFrame(loop);
  }
  function stopLoop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  // a sticker-style picture of the current frame (transparent background)
  function snapshot() {
    const wasVisible = world ? world.group.visible : true;
    if (world) world.group.visible = false; // the sticker is just the pet
    renderer.render(scene, camera);
    const c = document.createElement("canvas");
    // pixel style: blow the small render up with hard edges so the photo is full size
    const up = pixel ? Math.max(1, Math.round(pixelK * Math.min(window.devicePixelRatio || 1, 2))) : 1;
    c.width = canvas.width * up;
    c.height = canvas.height * up;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(canvas, 0, 0, c.width, c.height);
    if (world) { world.group.visible = wasVisible; renderer.render(scene, camera); }
    return c;
  }

  setCharacter(null);
  wake();
  startLoop();

  return {
    kind: "3d",
    setMood,
    bounce,
    wake,
    setCharacter,
    setPet,
    setRoom,
    setWorldTime,
    get room() { return room; },
    trick,
    get petId() { return petId; },
    get _rig() { return rig; },
    get _world() { return world; },
    get _stats() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries }; },
    play,
    zones: () => zoneShapes(),
    zoneAt,
    registerZone(z) { worldZones.push(z); },
    feedFood,
    snapshot,
    setTalking(v) { talking = !!v; },
    setViseme(name) { rig?.face.setViseme(name); },
    setPixel(v) { pixel = !!v; resize(); renderer.render(scene, camera); },
    mouthScreen() {
      if (!rig) return { x: 0.5, y: 0.6 };
      rig.face.group.updateWorldMatrix(true, false);
      tmp.copy(rig.face.open.position);
      rig.face.group.localToWorld(tmp);
      tmp.project(camera);
      return { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2 };
    },
    feedSnack,
    // --- drag feeding ---
    // client-px position + radius of the mouth (for hit tests)
    mouthPx() {
      if (!rig) return null;
      const { R, Mo } = geometryZones();
      return { x: Mo.x, y: Mo.y, R };
    },
    // finger holding a snack at client px (x,y), or null when let go. Mochi watches, leans and opens up as it nears.
    offerAt(x, y) {
      if (x == null || !rig) { offer = null; leanTarget = 0; rig?.face.setOoh(0); return 0; }
      const { R, Mo, E } = geometryZones();
      const dx = x - Mo.x, dy = y - Mo.y, d = Math.hypot(dx, dy);
      const prox = Math.max(0, Math.min(1, 1 - (d - R * 0.55) / (R * 2.4)));
      offer = { dx, dy, prox, R, ex: x - E.x, ey: y - E.y };
      leanTarget = Math.max(-0.2, Math.min(0.2, (dx / R) * 0.07)) * (0.4 + prox);
      rig.face.setOoh(prox);
      wake(); startLoop();
      return d / R;
    },
    // she chews for ms (returns when done); bites fire onBite(1..3)
    chew(ms = 1900, onBite) {
      return new Promise((resolve) => {
        offer = null; rig?.face.setOoh(0);
        setMood("eating"); wake(); startLoop();
        let n = 0;
        const step = () => { n++; sv -= 0.9 * M; jv += 0.5 * M; onBite?.(n); };
        const ids = [0.25, 0.85, 1.45].map((t, i) => setTimeout(step, t * ms / 1.9));
        setTimeout(() => { jv += 1.6 * M; wiggle = M; resolve(); }, ms);
      });
    },
    // turn her head away: "no thanks, I am full"
    nope() { if (!rig) return; offer = null; rig.face.setOoh(0); rig.face.squintBoth(0.7); sv -= 0.4 * M; look.tx = 1; setTimeout(() => (look.tx = 0), 700); },
    setListening(v) { listenTarget = v ? 1 : 0; if (v) setMood("curious"); else if (mood === "curious") setMood("idle"); },
    setPaused(v) { paused = !!v; if (paused) stopLoop(); else startLoop(); },
    setBusy(v) {
      busyMode = !!v;
      resize();
      renderer.render(scene, camera); // no blank frame while the canvas resizes
    },
    // screen position (0..1) of the top of the head, for placing a thought bubble
    headScreen() {
      const v = new THREE.Vector3(0, 2.0, 0).project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    setCalm(v) { reduce = !!v || matchMedia("(prefers-reduced-motion: reduce)").matches; M = reduce ? 0.3 : 1; rig?.face.setCalm(reduce); if (world) world.calm = reduce; },
    setAccessory(id) { accessoryId = id; applyAccessory(); },
    get mood() { return mood; },
    get name() { return characterName; },
    renderer,
  };
}
