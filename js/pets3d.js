// The friends you can choose from: Bun the bunny, Mimi the kitten and Boo the ghost.
// Every pet is built from a few soft shapes, with the same hand-made toy look as Mochi,
// its own little idle animations, and one signature trick.

import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";
import { Face } from "./face.js";

const lowPower = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const SPH = new THREE.SphereGeometry(1, lowPower ? 20 : 30, lowPower ? 14 : 22);
const CONE = new THREE.ConeGeometry(1, 1, lowPower ? 18 : 28, 1);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (p) => p * p * (3 - 2 * p);
const bell = (p) => Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- tiny particles: hearts, sparkles, droplets, clover, notes ----------
function particleTexture(kind) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.scale(2, 2);
  g.translate(32, 32);
  g.lineJoin = "round";
  if (kind === "heart") {
    g.fillStyle = "#ff6f9c"; g.strokeStyle = "#c93a68"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(-34, -2, -18, -26, 0, -9); g.bezierCurveTo(18, -26, 34, -2, 0, 20); g.fill(); g.stroke();
  } else if (kind === "spark") {
    g.fillStyle = "#fff3a6"; g.strokeStyle = "#f0b429"; g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 24; const a = (i / 8) * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke();
  } else if (kind === "drop") {
    g.fillStyle = "#9fd8ff"; g.strokeStyle = "#4a9fe0"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(22, 2, 20, 22, 0, 22); g.bezierCurveTo(-20, 22, -22, 2, 0, -24); g.fill(); g.stroke();
  } else if (kind === "clover") {
    g.fillStyle = "#8fdc8f"; g.strokeStyle = "#4fa84f"; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2 + 0.4); g.beginPath(); g.arc(0, -11, 10, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); }
  } else if (kind === "note") {
    g.fillStyle = "#b99cff"; g.strokeStyle = "#7a5cd6"; g.lineWidth = 4;
    g.beginPath(); g.ellipse(-6, 14, 11, 8, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(3, 12); g.lineTo(3, -22); g.lineTo(18, -14); g.stroke();
  } else if (kind === "bubble") {
    g.strokeStyle = "#8fd0ff"; g.lineWidth = 4; g.fillStyle = "rgba(200,235,255,0.35)";
    g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-8, -9, 6, 4, -0.6, 0, Math.PI * 2); g.fill();

  } else if (kind === "ghost") {
    g.fillStyle = "#ffffff"; g.strokeStyle = "#6a5cb0"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-17, 18); g.lineTo(-17, -4); g.bezierCurveTo(-17, -26, 17, -26, 17, -4); g.lineTo(17, 18);
    g.quadraticCurveTo(11, 11, 6, 18); g.quadraticCurveTo(0, 11, -6, 18); g.quadraticCurveTo(-11, 11, -17, 18); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#3a2d6b"; g.beginPath(); g.arc(-6, -4, 3, 0, 7); g.arc(6, -4, 3, 0, 7); g.fill();
    g.fillStyle = "rgba(255,132,178,.8)"; g.beginPath(); g.ellipse(-11, 3, 3.4, 2.2, 0, 0, 7); g.ellipse(11, 3, 3.4, 2.2, 0, 0, 7); g.fill();
  } else if (kind === "boo") {
    g.fillStyle = "#8f7bff"; g.strokeStyle = "#4a3b9a"; g.lineWidth = 4;
    g.beginPath(); g.roundRect(-28, -17, 56, 32, 14); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-6, 14); g.lineTo(-12, 26); g.lineTo(5, 14); g.fill();
    g.fillStyle = "#fff"; g.font = "800 21px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BOO!", 0, -1);
  } else {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createParticles(scene) {
  const textures = {};
  const live = [];
  const MAX = 16;
  return {
    emit(kind, pos, n = 1, { spread = 0.5, up = 1.6, size = 0.34, life = 1.1, gravity = 2.2 } = {}) {
      textures[kind] ||= particleTexture(kind);
      for (let i = 0; i < n && live.length < MAX; i++) {
        const mat = new THREE.SpriteMaterial({ map: textures[kind], transparent: true, depthTest: false, depthWrite: false });
        const spr = new THREE.Sprite(mat);
        spr.renderOrder = 70;
        spr.position.copy(pos);
        scene.add(spr);
        live.push({ spr, mat, t: 0, life: life * rnd(0.8, 1.2), size: size * rnd(0.8, 1.15), vx: rnd(-spread, spread), vy: up * rnd(0.6, 1.2), vz: rnd(-0.1, 0.3), g: gravity, spin: rnd(-1, 1) });
      }
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.t += dt;
        p.vy -= p.g * dt * 0.45;
        p.spr.position.x += p.vx * dt;
        p.spr.position.y += p.vy * dt;
        p.spr.position.z += p.vz * dt;
        const a = p.t / p.life;
        p.spr.scale.setScalar(p.size * Math.min(1, a * 8) * (1 - Math.max(0, a - 0.7) * 1.2));
        p.mat.opacity = Math.min(1, (1 - a) * 2.2);
        p.mat.rotation += p.spin * dt;
        if (a >= 1) { scene.remove(p.spr); p.mat.dispose(); live.splice(i, 1); }
      }
    },
    get active() { return live.length > 0; },
    clear() { for (const p of live) { scene.remove(p.spr); p.mat.dispose(); } live.length = 0; },
  };
}

// ---------- small builders ----------
function makeKit(outline, rim) {
  const mat = (color, o = {}) => toonMat(color, { rim, ...o });
  // a soft ellipsoid with an outline; `s` = radii, `p` = position
  const blob = (parent, color, s, p = [0, 0, 0], { rot, thick = 0.011, line = outline, o } = {}) => {
    const m = new THREE.Mesh(SPH, mat(color, o));
    m.scale.set(...s);
    m.position.set(...p);
    if (rot) m.rotation.set(...rot);
    if (line) withOutline(m, line, thick);
    parent.add(m);
    return m;
  };
  const cone = (parent, color, s, p = [0, 0, 0], { rot, thick = 0.011, line = outline } = {}) => {
    const m = new THREE.Mesh(CONE, mat(color));
    m.scale.set(...s);
    m.position.set(...p);
    if (rot) m.rotation.set(...rot);
    if (line) withOutline(m, line, thick);
    parent.add(m);
    return m;
  };
  const pivot = (parent, p, rot) => {
    const g = new THREE.Group();
    g.position.set(...p);
    if (rot) g.rotation.set(...rot);
    parent.add(g);
    return g;
  };
  return { mat, blob, cone, pivot };
}

// something that runs now and then when the pet is calm: { dur, run(p, rig, t) } where p goes 0..1
function makeIdler(list, gap = [5, 10]) {
  let wait = rnd(2.5, 5), cur = null, t0 = 0;
  return {
    step(dt, t, can, rig) {
      if (cur) {
        if (t0 === null) t0 = t; // forced idles start now
        const p = (t - t0) / cur.dur;
        if (p >= 1 || !can) { cur.end?.(rig); cur = null; wait = rnd(...gap); return; }
        cur.run(p, rig, t);
        return;
      }
      if (!can) return;
      wait -= dt;
      if (wait <= 0) { cur = list[Math.floor(Math.random() * list.length)]; t0 = t; cur.start?.(rig); }
    },
    force(name) { const a = list.find((x) => x.name === name); if (a) { cur?.end?.(); cur = a; t0 = null; a.start?.(); } },
    get running() { return cur?.name; },
  };
}

// ============================================================ BUN the bunny
function buildBun(ctx) {
  const OUT = "#c77b98", RIM = "#e6dcff";
  const k = makeKit(OUT, RIM);
  const root = new THREE.Group();
  const SC = 0.8;
  root.scale.setScalar(SC);

  const bodyG = k.pivot(root, [0, 0, 0]);
  k.blob(bodyG, "#fff3f7", [0.8, 0.68, 0.72], [0, 0.68, -0.06]);
  k.blob(bodyG, "#ffe4ec", [0.5, 0.4, 0.18], [0, 0.6, 0.55], { line: null }); // belly
  const tail = k.blob(bodyG, "#ffffff", [0.26, 0.26, 0.24], [0, 0.66, -0.74]);
  const feet = [-1, 1].map((s) => k.blob(bodyG, "#fff3f7", [0.3, 0.17, 0.44], [s * 0.42, 0.15, 0.46], { thick: 0.013 }));
  const pawL = k.pivot(bodyG, [-0.44, 0.9, 0.5]);
  const pawR = k.pivot(bodyG, [0.44, 0.9, 0.5]);
  for (const [g, s] of [[pawL, -1], [pawR, 1]]) k.blob(g, "#fff3f7", [0.15, 0.24, 0.15], [s * 0.0, -0.2, 0.1], { rot: [0.2, 0, -s * 0.2], thick: 0.013 });

  const HY = 1.55, HZ = 0.05;
  const head = k.pivot(root, [0, HY, HZ]);
  const HR = [0.94, 0.8, 0.82];
  k.blob(head, "#fff3f7", HR, [0, 0, 0], { thick: 0.012 });
  const face = new Face({ center: [0, 0, 0], radii: HR, eyeColor: "#d46aa0", eyeScale: 1.32, eyeX: 0.5, eyeY: -0.02, mouthY: -0.4, blushRGB: "255,128,170" });
  head.add(face.group);

  // little pink nose
  const ns = face.surf(0, -HR[1] * 0.17, 0.045);
  const nose = k.blob(head, "#ff8fb0", [0.075, 0.055, 0.05], ns.pos.toArray(), { thick: 0.007 });
  nose.lookAt(ns.pos.clone().add(ns.n));

  // two long ears; the right one flops a little
  const mkEar = (side) => {
    const piv = k.pivot(head, [side * 0.34, HR[1] * 0.86, -0.02]);
    const ear = k.blob(piv, "#fff3f7", [0.17, 0.52, 0.1], [0, 0.5, 0], { thick: 0.012 });
    k.blob(ear, "#ffb3c7", [0.6, 0.78, 0.4], [0, 0.04, 0.55], { line: null });
    return piv;
  };
  const earL = mkEar(-1), earR = mkEar(1);

  const headAnchor = k.pivot(head, [0, 0.0, 0.18]);
  headAnchor.scale.setScalar(0.85);

  // ---- animation state
  const e = { lz: 0.12, rz: -0.5, lx: 0, rx: 0.15, nose: 1, hop: 0, flop: 0 };
  const idler = makeIdler([
    { name: "nose", dur: 2.2, run: (p) => { e.nose = 1 + Math.max(0, Math.sin(p * Math.PI * 12)) * 0.45 * bell(p * 1.2); nose.position.y += 0; head.rotation.x = 0.04 * bell(p); } },
    { name: "flick", dur: 1.0, run: (p) => { earR.rotation.z += Math.sin(p * Math.PI * 4) * 0.4 * (1 - p); earR.rotation.x += Math.sin(p * Math.PI * 4) * 0.25 * (1 - p); } },
    { name: "loaf", dur: 3.0, run: (p, r) => { const b = bell(p * 1.1); bodyG.scale.set(1 + 0.08 * b, 1 - 0.16 * b, 1 + 0.08 * b); head.position.y = HY - 0.2 * b; feet.forEach((f) => (f.visible = b < 0.5)); }, end: () => feet.forEach((f) => (f.visible = true)) },
    { name: "peek", dur: 2.4, run: (p) => { head.rotation.z = Math.sin(p * Math.PI * 2) * 0.22; head.rotation.y = Math.sin(p * Math.PI * 2) * 0.3; earL.rotation.z += 0.1 * bell(p); } },
    { name: "wash", dur: 2.2, run: (p) => { const b = bell(p * 1.15); pawL.position.y = 0.9 + 0.62 * b; pawL.position.z = 0.5 + 0.18 * b; pawL.position.x = -0.44 + 0.3 * b; pawL.rotation.z = Math.sin(p * Math.PI * 14) * 0.25 * b; head.rotation.x = 0.1 * b; } },
  ]);
  let trickT = -1;

  return {
    hands: [{ node: pawL, side: -1, apply: (k) => (pawL.rotation.z = -2.3 * k) }, { node: pawR, side: 1, apply: (k) => (pawR.rotation.z = 2.3 * k) }],
    parts: { ears: [{ node: earL, l: [0, 0.5, 0] }, { node: earR, l: [0, 0.5, 0] }], tail: [tail], feet },
    root, face, headAnchor, arms: [], footprint: 1.15, scale: SC, rim: RIM, ground: 0xe5d8ff, key: 0xfff8fb, hemi: 0xfff6fa,
    accessory: { pos: [0.0, -0.05, 0.22], scale: 0.9, rot: [0.35, 0, 0.1] },
    label: "Bun, a fluffy white bunny with long ears and big sparkly eyes",
    update(s, t, dt) {
      const M = s.M;
      // base pose
      bodyG.scale.set(1, 1, 1);
      head.position.y = HY; head.rotation.set(0, 0, 0);
      pawL.position.set(-0.44, 0.9, 0.5); pawL.rotation.set(0, 0, 0);
      e.nose = 1;
      // ears follow the mood
      let lz = 0.12, rz = -0.5, lx = 0, rx = 0.15;
      if (s.mood === "sleepy") { lz = 1.05; rz = -1.1; lx = 0.35; rx = 0.35; }
      else if (s.mood === "hungry") { lz = 0.35; rz = -0.95; lx = 0.15; rx = 0.4; }
      else if (s.listening > 0.3 || s.mood === "curious") { lz = 0.05; rz = -0.06; lx = -0.18; rx = -0.18; }
      else if (s.mood === "happy" || s.mood === "eating") { lz = 0.22 + Math.sin(t * 8) * 0.06 * M; rz = -0.3 - Math.sin(t * 8 + 1) * 0.06 * M; }
      else if (s.mood === "thinking") { lz = 0.04; rz = -0.3; lx = -0.1; }
      const kk = Math.min(1, dt * 7);
      e.lz = lerp(e.lz, lz, kk); e.rz = lerp(e.rz, rz, kk); e.lx = lerp(e.lx, lx, kk); e.rx = lerp(e.rx, rx, kk);
      const breath = Math.sin(t * 1.8) * 0.03 * M;
      earL.rotation.set(e.lx, 0, e.lz + breath);
      earR.rotation.set(e.rx, 0, e.rz - breath);
      if (s.talking) { earL.rotation.z += Math.sin(t * 11) * 0.04 * M; earR.rotation.z += Math.sin(t * 9) * 0.04 * M; }
      tail.scale.setScalar(0.26 * (1 + (s.mood === "happy" ? Math.sin(t * 14) * 0.1 * M : 0)));
      // gentle curious tilt when she is listening
      head.rotation.z += s.listening * 0.12;

      idler.step(dt, t, s.mood === "idle" && !s.talking && s.listening < 0.2 && trickT < 0 && s.M > 0.5, this);
      nose.scale.set(0.075, 0.055 * e.nose, 0.05);

      if (trickT >= 0) {
        trickT += dt;
        const p = trickT / 1.3;
        if (p >= 1) { trickT = -1; } else {
          const f = bell(p);
          earL.rotation.z += Math.sin(p * Math.PI * 6) * 0.7 * f; earR.rotation.z += Math.sin(p * Math.PI * 6 + 1.2) * 0.7 * f;
          root.rotation.y = Math.sin(p * Math.PI) * 0.9;
          bodyG.rotation.z = Math.sin(p * Math.PI * 2) * 0.16;
        }
      } else { root.rotation.y = 0; bodyG.rotation.z = 0; }
    },
    trick(fx) {
      if (trickT >= 0) return;
      trickT = 0;
      fx.hop(3.2); fx.squash(-0.9);
      fx.later(0.45, () => fx.emit("clover", fx.at(0, 2.0, 0.5), 3, { spread: 0.7, up: 1.4 }));
      fx.later(0.85, () => { fx.emit("heart", fx.at(0, 1.6, 0.8), 2); fx.squash(0.5); });
      return 1.5;
    },
    idleNames: ["nose", "flick", "loaf", "peek", "wash"],
    playIdle: (n) => idler.force(n),
  };
}

// ============================================================ MIMI the kitten
function buildMimi(ctx) {
  const OUT = "#b45f33", RIM = "#ffe2bd";
  const k = makeKit(OUT, RIM);
  const root = new THREE.Group();
  const SC = 0.92;
  root.scale.setScalar(SC);
  const ORANGE = "#ffb86b", STRIPE = "#f08a35", CREAM = "#fff0dc";

  const bodyG = k.pivot(root, [0, 0, 0]);
  k.blob(bodyG, ORANGE, [0.74, 0.64, 0.7], [0, 0.64, -0.06]);
  k.blob(bodyG, CREAM, [0.46, 0.4, 0.17], [0, 0.6, 0.5], { line: null });
  for (const [x, y, w] of [[0, 1.02, 0.1], [-0.2, 0.98, 0.08], [0.2, 0.98, 0.08]]) k.blob(bodyG, STRIPE, [w * 0.7, 0.05, 0.2], [x, y, -0.16], { line: null, rot: [0.5, 0, 0] });
  const feet = [-1, 1].map((s) => k.blob(bodyG, CREAM, [0.26, 0.15, 0.36], [s * 0.36, 0.14, 0.5], { thick: 0.013 }));
  const pawL = k.pivot(bodyG, [-0.52, 0.9, 0.44]);
  const pawR = k.pivot(bodyG, [0.52, 0.9, 0.44]);
  for (const [g, s] of [[pawL, -1], [pawR, 1]]) { k.blob(g, ORANGE, [0.14, 0.24, 0.14], [0, -0.2, 0.08], { rot: [0.2, 0, -s * 0.15], thick: 0.013 }); k.blob(g, CREAM, [0.1, 0.07, 0.1], [0, -0.4, 0.14], { line: null }); }

  // tail: four soft joints so it can curl and swish
  const tailJoints = [];
  let parent = k.pivot(bodyG, [0, 0.55, -0.7], [0.45, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const j = parent;
    k.blob(j, i === 3 ? CREAM : i === 1 ? STRIPE : ORANGE, [0.13 - i * 0.012, 0.13 - i * 0.012, 0.2], [0, 0, -0.18], { thick: 0.012 });
    tailJoints.push(j);
    parent = k.pivot(j, [0, 0, -0.34], [0.28, 0, 0]);
  }

  const HY = 1.5;
  const head = k.pivot(root, [0, HY, 0.06]);
  const HR = [1.02, 0.84, 0.82];
  k.blob(head, ORANGE, HR, [0, 0, 0], { thick: 0.012 });
  const face = new Face({ center: [0, 0, 0], radii: HR, eyeColor: "#35b88c", eyeScale: 1.22, eyeX: 0.5, eyeY: 0.0, mouthY: -0.42, blushRGB: "255,140,120" });
  head.add(face.group);

  // forehead stripes and cheek marks
  const stripe = (x, y, w, h, rz) => {
    const s = face.surf(x, y, 0.012);
    const m = k.blob(head, STRIPE, [w, h, 0.02], s.pos.toArray(), { line: null });
    m.lookAt(s.pos.clone().add(s.n));
    m.rotateZ(rz);
  };
  stripe(0, HR[1] * 0.62, 0.05, 0.17, 0);
  stripe(-0.17, HR[1] * 0.58, 0.04, 0.14, 0.35);
  stripe(0.17, HR[1] * 0.58, 0.04, 0.14, -0.35);
  for (const s of [-1, 1]) { stripe(s * HR[0] * 0.9, -HR[1] * 0.02, 0.15, 0.03, s * 0.2); stripe(s * HR[0] * 0.88, HR[1] * 0.12, 0.13, 0.03, -s * 0.15); }

  // triangle nose and whiskers
  const ns = face.surf(0, -HR[1] * 0.17, 0.045);
  const nose = k.cone(head, "#ff8a9d", [0.07, 0.055, 0.05], ns.pos.toArray(), { thick: 0.007, rot: [Math.PI, 0, 0] });
  nose.lookAt(ns.pos.clone().add(ns.n)); nose.rotateX(-Math.PI / 2); nose.rotateX(Math.PI);
  // muzzle pads: two soft cream puffs under the nose that the whiskers grow from
  for (const sd of [-1, 1]) {
    const pd = face.surf(sd * 0.15, -HR[1] * 0.3, 0.02);
    const pad = k.blob(head, CREAM, [0.115, 0.08, 0.05], pd.pos.toArray(), { line: null });
    pad.lookAt(pd.pos.clone().add(pd.n));
  }
  // whiskers: 3 per side, thin tapered curved strokes. Each one is built in head space as a path that
  // hugs the cheek then lifts away past the face edge. Own geometry (never a scaled shared cylinder),
  // plain opaque material, so nothing stretches, inverts or sorts wrongly.
  const whiskerMat = new THREE.MeshBasicMaterial({ color: "#a65a2e" });
  const whiskerGeo = (sd, y0, slope, len) => {
    const x0 = 0.2, pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const x = x0 + t * len;
      const y = y0 + slope * (x - x0) * 1.0 - 0.12 * t * t * len; // fans out, tips droop
      const f = face.surf(Math.min(x, HR[0] * 0.9), y, 0);
      const z = f.pos.z + 0.035 + 0.16 * t * t; // hugs the cheek, then lifts off it
      pts.push(new THREE.Vector3(sd * x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const SEG = 14, RAD = 5, frames = curve.computeFrenetFrames(SEG, false);
    const pos = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, c = curve.getPointAt(t), r = 0.0125 * (1 - t) + 0.0025 * t;
      for (let j = 0; j < RAD; j++) {
        const a = (j / RAD) * Math.PI * 2, n = frames.normals[i], bn = frames.binormals[i];
        pos.push(c.x + r * (Math.cos(a) * n.x + Math.sin(a) * bn.x), c.y + r * (Math.cos(a) * n.y + Math.sin(a) * bn.y), c.z + r * (Math.cos(a) * n.z + Math.sin(a) * bn.z));
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
      const a = i * RAD + j, b = i * RAD + ((j + 1) % RAD), c = a + RAD, d = b + RAD;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const whiskers = [];
  for (const sd of [-1, 1]) [[-HR[1] * 0.27, 0.0, 0.62], [-HR[1] * 0.33, -0.12, 0.7], [-HR[1] * 0.39, -0.26, 0.62]].forEach(([y0, slope, len], i) => {
    // pivot sits on the pad end of the whisker so sway and twitch turn it around its root
    const root0 = new THREE.Vector3(sd * 0.2, y0, face.surf(0.2, y0, 0).pos.z + 0.035);
    const g = new THREE.Group();
    g.position.copy(root0);
    const m = new THREE.Mesh(whiskerGeo(sd, y0, slope, len), whiskerMat);
    m.position.copy(root0).negate();
    g.add(m);
    head.add(g);
    whiskers.push({ g, sd, i });
  });
  let twitch = 0, twitchWait = 2, prevHz = 0, lag = 0;

  // pointy ears
  const mkEar = (side) => {
    const piv = k.pivot(head, [side * 0.64, HR[1] * 0.58, -0.04], [0, 0, -side * 0.3]);
    const ear = k.cone(piv, ORANGE, [0.3, 0.52, 0.14], [0, 0.26, 0], { thick: 0.012 });
    k.cone(ear, "#ffc1b8", [0.6, 0.66, 0.5], [0, -0.02, 0.4], { line: null });
    return piv;
  };
  const earL = mkEar(-1), earR = mkEar(1);

  const headAnchor = k.pivot(head, [0, 0.02, 0.2]);
  headAnchor.scale.setScalar(0.9);

  const e = { lz: 0.3, rz: -0.3, blinkHold: 0 };
  const idler = makeIdler([
    { name: "slowblink", dur: 2.4, run: (p, r) => { face.hold = p < 0.25 ? p / 0.25 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3; head.rotation.z = 0.06 * bell(p); }, end: () => (face.hold = 0) },
    { name: "wash", dur: 2.6, run: (p) => { const b = bell(p * 1.12); pawR.position.set(0.52 - 0.3 * b, 0.9 + 0.66 * b, 0.44 + 0.2 * b); pawR.rotation.z = Math.sin(p * Math.PI * 12) * 0.3 * b; head.rotation.x = 0.1 * b; head.rotation.z = -0.08 * b + Math.sin(p * Math.PI * 6) * 0.04 * b; face.hold = 0.6 * b; }, end: () => (face.hold = 0) },
    { name: "swish", dur: 2.6, run: (p, r) => { e.swish = bell(p); } , end: () => (e.swish = 0) },
    { name: "stretch", dur: 2.8, run: (p) => { const b = bell(p * 1.05); bodyG.scale.set(1 + 0.12 * b, 1 - 0.16 * b, 1 + 0.18 * b); head.position.y = HY - 0.34 * b; head.position.z = 0.06 + 0.32 * b; head.rotation.x = 0.28 * b; face.hold = 0.8 * b; }, end: () => (face.hold = 0) },
    { name: "earTwitch", dur: 0.9, run: (p) => { earL.rotation.z += Math.sin(p * Math.PI * 6) * 0.25 * (1 - p); } },
  ]);
  let trickT = -1, pounced = false;
  let trickPounce = () => {};

  return {
    hands: [{ node: pawL, side: -1, apply: (k) => (pawL.rotation.z = -2.3 * k) }, { node: pawR, side: 1, apply: (k) => (pawR.rotation.z = 2.3 * k) }],
    parts: { ears: [{ node: earL, l: [0, 0.3, 0] }, { node: earR, l: [0, 0.3, 0] }], tail: tailJoints, tailVisible: true, feet },
    root, face, headAnchor, arms: [], footprint: 1.2, scale: SC, rim: RIM, ground: 0xffd7a8, key: 0xfff6e8, hemi: 0xfff7ee,
    accessory: { pos: [0, 0.05, 0.2], scale: 0.95, rot: [0.2, 0, 0.15] },
    label: "Mimi, a soft orange kitten with green eyes and whiskers",
    update(s, t, dt) {
      const M = s.M;
      bodyG.scale.set(1, 1, 1);
      head.position.set(0, HY, 0.06); head.rotation.set(0, 0, 0);
      pawR.position.set(0.52, 0.9, 0.44); pawR.rotation.set(0, 0, 0);
      e.swish = e.swish || 0;
      face.hold = 0;
      // ears
      let lz = 0.3, rz = -0.3;
      if (s.mood === "sleepy") { lz = 0.7; rz = -0.7; }
      else if (s.mood === "hungry") { lz = 0.85; rz = -0.85; }
      else if (s.listening > 0.3 || s.mood === "curious") { lz = 0.05; rz = -0.05; }
      else if (s.mood === "happy") { lz = 0.2; rz = -0.2; }
      const kk = Math.min(1, dt * 8);
      e.lz = lerp(e.lz, lz, kk); e.rz = lerp(e.rz, rz, kk);
      earL.rotation.z = e.lz; earR.rotation.z = e.rz;
      earL.rotation.x = earR.rotation.x = s.mood === "sleepy" ? 0.25 : 0;
      // tail follows her mood: slow idle sway, fast wiggle when happy, droop when sleepy or hungry
      const speed = s.mood === "happy" || s.mood === "eating" ? 7 : 1.4 + e.swish * 3;
      const amp = (s.mood === "sleepy" || s.mood === "hungry" ? 0.1 : s.mood === "happy" ? 0.4 : 0.22 + e.swish * 0.3) * M;
      tailJoints.forEach((j, i) => {
        j.rotation.y = Math.sin(t * speed - i * 0.7) * amp * (0.5 + i * 0.35);
        j.rotation.x = (i === 0 ? 0.45 : 0.28) - (s.mood === "sleepy" || s.mood === "hungry" ? (i === 0 ? 0.5 : 0.2) : 0);
      });
      head.rotation.z += s.listening * 0.14;
      if (s.mood === "curious" || s.mood === "thinking") head.rotation.z += Math.sin(t * 1.4) * 0.05;
      // whiskers: lag behind head tilts, breathe, twitch every few seconds, flutter when talking
      lag += ((-(head.rotation.z - prevHz) / Math.max(dt, 1e-3)) * 0.05 - lag) * Math.min(1, dt * 10); prevHz = head.rotation.z;
      if ((twitchWait -= dt) <= 0) { twitch = 1; twitchWait = 2.5 + Math.random() * 3.5; }
      twitch = Math.max(0, twitch - dt * 2.5);
      const tw = Math.sin(twitch * 26) * 0.1 * twitch * M;
      for (const { g, sd, i } of whiskers) {
        g.rotation.z = sd * (Math.sin(t * 1.6 + i) * 0.015 * M + tw * (0.6 + i * 0.2) + (s.talking ? Math.sin(t * 15 + i) * 0.04 : 0)) + lag * (i - 1) * 0.5;
        g.rotation.y = sd * (Math.sin(t * 1.1 + i * 1.7) * 0.02 * M + tw * 0.4);
      }

      idler.step(dt, t, s.mood === "idle" && !s.talking && s.listening < 0.2 && trickT < 0 && M > 0.5, this);

      if (trickT >= 0) {
        trickT += dt;
        const T = 1.6, p = trickT / T;
        if (p >= 1) { trickT = -1; pounced = false; bodyG.rotation.x = 0; root.position.z = 0; } else {
          if (p < 0.5) { // wiggle the rear, eyes locked on
            const w = Math.min(1, p / 0.12);
            bodyG.position.x = Math.sin(t * 60) * 0.045 * w;
            bodyG.scale.set(1 + 0.06 * w, 1 - 0.1 * w, 1);
            head.position.y = HY - 0.12 * w; head.rotation.x = 0.12 * w;
            tailJoints.forEach((j, i) => { j.rotation.y = Math.sin(t * 28 - i) * 0.6; });
          } else {
            bodyG.position.x = 0;
            if (!pounced) { pounced = true; trickPounce(); }
            const q = (p - 0.5) / 0.5;
            root.position.z = Math.sin(Math.min(1, q * 1.4) * Math.PI) * 0.0 + ease(Math.min(1, q * 2)) * 0.5 * (1 - q);
            head.rotation.x = -0.1 * bell(q);
            pawL.position.set(-0.52, 0.9 + 0.3 * bell(q), 0.44 + 0.5 * bell(q)); pawR.position.set(0.52, 0.9 + 0.3 * bell(q), 0.44 + 0.5 * bell(q));
          }
        }
      } else bodyG.position.x = 0;
    },
    trick(fx) {
      if (trickT >= 0) return;
      trickT = 0; pounced = false;
      trickPounce = () => { fx.hop(3.0); fx.squash(0.7); fx.emit("spark", fx.at(0, 1.1, 1.2), 4, { spread: 0.9, up: 1.2 }); fx.later(0.5, () => { fx.squash(-1.0); fx.emit("heart", fx.at(0, 1.8, 0.6), 2); }); };
      return 1.7;
    },
    idleNames: ["slowblink", "wash", "swish", "stretch", "earTwitch"],
    poke(zone) { if (zone === "nose") twitch = 1; },
    playIdle: (n) => idler.force(n),
  };
}

// ============================================================ BOO the little ghost
// DROP-IN for js/pets3d.js: paste this block in place of buildPip (above the PET_BUILDERS map)
// and change the map to { bun: buildBun, mimi: buildMimi, boo: buildBoo }.
// Needs only what pets3d.js already has in scope: THREE, toonMat, withOutline, Face, makeKit, makeIdler,
// lerp, ease, bell, rnd, lowPower. Plus two new particle kinds ("ghost", "boo") in particleTexture (see BOO_PARTICLES below).

// ---- one soft sheet: dome head, gentle bell body, rolled wavy hem (a lathe that we ripple) ----
function booBody(segs) {
  const pts = [];
  const push = (r, y) => pts.push(new THREE.Vector2(r, y));
  push(0.0, 0.05);                                                    // bottom centre (hidden)
  for (let i = 0; i <= 6; i++) { const b = (i / 6) * Math.PI / 2; push(0.62 + 0.38 * Math.sin(b), 0.07 + 0.25 * (1 - Math.cos(b))); } // rolled hem
  for (let i = 1; i <= 8; i++) { const q = i / 8, e = q * q * (3 - 2 * q); push(1.0 + (0.8 - 1.0) * e, 0.32 + 0.38 * q); }               // skirt: pinches in under the head, flares at the hem
  const u0 = Math.asin(-0.45 / 0.84);
  for (let i = 1; i <= 26; i++) { const u = u0 + (Math.PI / 2 - u0) * (i / 26); push(0.92 * Math.cos(u), 1.15 + 0.84 * Math.sin(u)); } // head: an egg the Face can sit on
  const geo = new THREE.LatheGeometry(pts, segs);
  const pos = geo.attributes.position, n = pos.count;
  const rest = new Float32Array(pos.array);
  const th = new Float32Array(n), w = new Float32Array(n), rf = new Float32Array(n);
  const col = new Float32Array(n * 3);
  const top = new THREE.Color("#f7f4ff"), low = new THREE.Color("#c9d6ff"), c = new THREE.Color();
  const low_ = [];
  for (let i = 0; i < n; i++) {
    const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
    rest[i * 3 + 2] = z * 0.95; // a little flatter front to back
    th[i] = Math.atan2(x, z);
    const r = Math.hypot(x, z);
    rf[i] = Math.min(1, r / 0.35);
    const q = Math.max(0, Math.min(1, (0.72 - y) / 0.5)); w[i] = q * q * (3 - 2 * q);
    if (w[i] > 0) low_.push(i);
    c.copy(top).lerp(low, Math.max(0, Math.min(1, (1.0 - y) / 0.85)) ** 1.4);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const P = pos.array, cols = pts.length;
  P.set(rest); // the flatter front-to-back shape applies everywhere, not just on the hem
  const fixNormals = () => {
    geo.computeVertexNormals();
    const N = geo.attributes.normal.array;
    for (let j = 0; j < cols; j++) { // close the seam and the poles
      const a = j, b = segs * cols + j;
      for (let k = 0; k < 3; k++) { const m = (N[a * 3 + k] + N[b * 3 + k]) / 2; N[a * 3 + k] = N[b * 3 + k] = m; }
    }
    for (let i = 0; i <= segs; i++) { const t = i * cols, u = i * cols + cols - 1; N[t * 3] = N[t * 3 + 2] = 0; N[t * 3 + 1] = -1; N[u * 3] = N[u * 3 + 2] = 0; N[u * 3 + 1] = 1; }
    geo.attributes.normal.needsUpdate = true;
  };
  // amp: how far the lobes hang, ph: how far the ripple has travelled, lobes: how many tails
  const ripple = (amp, ph, lobes = 5, calm = 0) => {
    for (const i of low_) {
      const pt = Math.abs(Math.cos((lobes * th[i] - ph) / 2)); // round tips, sharp little valleys: a scalloped hem
      const d = amp * w[i] * (0.45 + (pt - 0.45) * rf[i]);
      P[i * 3] = rest[i * 3] * (1 + 0.035 * w[i] * (pt - 0.4) * rf[i] + calm * 0);
      P[i * 3 + 2] = rest[i * 3 + 2] * (1 + 0.035 * w[i] * (pt - 0.4) * rf[i]);
      P[i * 3 + 1] = rest[i * 3 + 1] - d;
    }
    pos.needsUpdate = true;
  };
  ripple(0.2, 0); fixNormals();
  return { geo, ripple, fixNormals };
}

function buildBoo(ctx) {
  const OUT = "#b3a4ee", RIM = "#b9eeff";
  const k = makeKit(OUT, RIM);
  const root = new THREE.Group();
  const SC = 0.95;
  root.scale.setScalar(SC);
  const HOVER = 0.42, FY = 1.15;

  // soft shadow under her that breathes with the bob
  const shTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, "rgba(70,56,150,0.34)"); r.addColorStop(0.6, "rgba(70,56,150,0.14)"); r.addColorStop(1, "rgba(70,56,150,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.008; shadow.renderOrder = -3;
  root.add(shadow);

  // a faint spooky-sweet aura behind her
  const auraTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, "rgba(205,196,255,0.55)"); r.addColorStop(0.6, "rgba(190,230,255,0.22)"); r.addColorStop(1, "rgba(190,230,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, transparent: true, depthWrite: false }));
  aura.scale.set(3.9, 3.9, 1); aura.position.set(0, 1.45 + HOVER, -1.0); aura.renderOrder = -5;
  root.add(aura);

  const bodyG = k.pivot(root, [0, HOVER, 0]);
  const B = booBody(lowPower ? 40 : 64);
  const bodyMat = k.mat("#ffffff").clone();
  bodyMat.vertexColors = true;
  const bodyMesh = new THREE.Mesh(B.geo, bodyMat);
  withOutline(bodyMesh, OUT, 0.012);
  bodyG.add(bodyMesh);
  // a lighter, glowy tummy patch (painted on, no outline)
  const glow = { scale: { set() {} } }; // (tummy glow is painted with vertex colours instead)

  // stubby floating arms (no shoulders; they just hover next to her)
  const ARM = [-1, 1].map((s) => {
    const g = k.pivot(bodyG, [s * 0.95, 0.98, 0.16]);
    k.blob(g, "#f6f3ff", [0.15, 0.23, 0.14], [0, -0.17, 0.02], { thick: 0.013 });
    return { g, s };
  });
  const armRest = (a, rz, x = 0.95, y = 0.98, z = 0.16, rx = 0) => { a.g.position.set(a.s * x, y, z); a.g.rotation.set(rx, 0, a.s * rz); };

  // tiny curly tail and a wisp on top
  const tail = [];
  let tp = k.pivot(bodyG, [0, 0.55, -0.82], [0.9, 0, 0]);
  [[0.12, 0.17], [0.07, 0.11]].forEach(([r, l]) => { k.blob(tp, "#e9edff", [r, r, l], [0, 0, -l * 0.7], { thick: 0.012 }); tail.push(tp); tp = k.pivot(tp, [0, 0, -l * 1.5], [0.7, 0, 0]); });
  const wisp = [];
  let wp = k.pivot(bodyG, [0.03, FY + 0.84 * 0.985, 0.03], [0, 0, -0.1]);
  [[0.085, 0.13, 0.12], [0.05, 0.1, 0.09]].forEach(([r, l, s2], i) => { k.blob(wp, "#fbf9ff", [r, l, r * 0.9], [0, l * 0.8, 0], { thick: 0.011 }); wisp.push(wp); wp = k.pivot(wp, [0, l * 1.55, 0], [0, 0, -0.55]); });
  // the face sits on the dome: wide set eyes, low smile, rosy cheeks
  const FR = [0.92, 0.84, 0.874];
  const face = new Face({ center: [0, FY, 0], radii: FR, eyeColor: "#6c78ff", eyeScale: 1.38, eyeX: 0.47, eyeY: -0.06, mouthY: -0.34, blushRGB: "255,105,160", mouth: "smile" });
  bodyG.add(face.group);

  const headAnchor = k.pivot(bodyG, [0, FY, 0.04]);
  headAnchor.scale.setScalar(0.9);

  // ---- hands: k 0..1 lifts the arm out; past 0.6 it swings in and covers the eyes (peek-a-boo)
  const cover = (a, c) => { // c 0..1 toward the face
    const s = a.s;
    a.g.position.set(s * lerp(0.95, 0.34, c), lerp(0.98, 1.12, c), lerp(0.16, 0.9, c));
    a.g.rotation.set(lerp(0, -0.6, c), 0, s * lerp(0, 0, c));
  };
  const handApply = (a) => (kk) => {
    const lift = Math.min(1, kk / 0.6), c = Math.max(0, (kk - 0.6) / 0.4);
    armRest(a, 0.5 + 1.9 * lift);
    if (c > 0) { const s = a.s; a.g.position.set(s * lerp(0.95, 0.34, c), lerp(0.98 + 0.3, 1.0, c), lerp(0.16, 0.92, c)); a.g.rotation.set(lerp(0, -0.3, c), 0, s * lerp(2.4, 3.0, c)); }
  };

  // ---- animation state
  const e = { dx: 0, spin: 0, cover: 0, shiver: 0, wave: 0, amp: 0.16, ph: 0, hop: 0, flare: 0, tilt: 0 };
  const idler = makeIdler([
    { name: "drift", dur: 4.2, run: (p) => { e.dx = Math.sin(p * Math.PI * 2) * 0.32; e.tilt = -Math.cos(p * Math.PI * 2) * 0.1 * bell(p * 1.0 + 0.0); e.flare = 0.25; }, end: () => { e.dx = 0; e.flare = 0; } },
    { name: "twirl", dur: 2.3, run: (p) => { e.spin = ease(Math.min(1, p * 1.15)) * Math.PI * 2; e.flare = bell(p) * 0.9; }, end: () => { e.spin = 0; e.flare = 0; } },
    { name: "shy", dur: 2.8, run: (p) => { e.cover = p < 0.22 ? ease(p / 0.22) : p < 0.72 ? 1 : 1 - ease((p - 0.72) / 0.28); face.hold = e.cover; e.tilt = 0.1 * e.cover; }, end: () => { e.cover = 0; face.hold = 0; e.tilt = 0; } },
    { name: "shiver", dur: 1.4, run: (p) => { e.shiver = bell(p); e.flare = 0.5 * bell(p); }, end: () => { e.shiver = 0; e.flare = 0; } },
    { name: "wave", dur: 2.1, run: (p) => { e.wave = Math.min(1, p * 6, (1 - p) * 6); e.tilt = -0.07 * e.wave; }, end: () => { e.wave = 0; e.tilt = 0; } },
  ]);
  let trickT = -1;
  const hands = ARM.map((a) => ({ node: a.g, side: a.s, apply: handApply(a) }));
  let nrm = 0, lastAmp = -1;

  return {
    hands, root, face, headAnchor, arms: [], footprint: 0.01, scale: SC, rim: RIM, ground: 0x9d94f5, key: 0xfffaff, hemi: 0xf3f0ff,
    accessory: { pos: [0, -0.04, 0.0], scale: 1.0, rot: [0.12, 0, 0.06] },
    label: "Boo, a soft white ghost with big sparkly eyes, rosy cheeks and a wavy hem",
    update(s, t, dt) {
      const M = s.M;
      const sleepy = s.mood === "sleepy", happy = s.mood === "happy" || s.mood === "eating", hungry = s.mood === "hungry";
      // idle pose
      e.dx *= 1; const bob = Math.sin(t * 1.7) * 0.065 * M + Math.sin(t * 0.9 + 1) * 0.02 * M;
      const hoverT = sleepy ? 0.14 : hungry ? 0.3 : HOVER;
      e.hover = lerp(e.hover ?? HOVER, hoverT, Math.min(1, dt * 3));
      let y = e.hover + bob, x = e.dx, rz = e.tilt, sy = 1, sx = 1;
      face.hold = Math.max(face.hold, 0);
      // arms rest a little out; mood changes the pose
      let aL = 0.5 + Math.sin(t * 1.9) * 0.06 * M, aR = 0.5 + Math.sin(t * 1.9 + 1.4) * 0.06 * M;
      let ax = 0.95, ay = 0.98, az = 0.16;
      if (happy) { aL = 1.35 + Math.sin(t * 9) * 0.4 * M; aR = 1.35 + Math.sin(t * 9 + 2) * 0.4 * M; }
      else if (hungry) { aL = aR = 0.15; ax = 0.78; ay = 0.62; az = 0.52; }
      else if (sleepy) { aL = aR = 0.2; }
      else if (s.listening > 0.3) { aR = 2.3; aL = 0.4; rz += 0.12 * s.listening; }
      else if (s.mood === "thinking") { aR = 2.9; ax = 0.78; ay = 0.75; az = 0.62; rz += Math.sin(t * 1.4) * 0.04; }
      else if (s.mood === "curious") rz += Math.sin(t * 1.4) * 0.05;
      if (s.talking) { aL += Math.sin(t * 7) * 0.12; aR += Math.sin(t * 6 + 1) * 0.12; y += Math.abs(Math.sin(t * 11)) * 0.015; }
      if (sleepy) { rz += 0.08; sy = 0.96 + Math.sin(t * 1.2) * 0.012; }
      // idles
      idler.step(dt, t, s.mood === "idle" && !s.talking && s.listening < 0.2 && trickT < 0 && M > 0.5, this);
      if (e.wave) aR = lerp(aR, 2.5 + Math.sin(t * 12) * 0.35, e.wave);
      if (e.spin) { aL = aR = lerp(aL, 1.3, bell(e.spin / (Math.PI * 2))); }
      if (e.shiver) { x += Math.sin(t * 55) * 0.02 * e.shiver; aL = aR = lerp(aL, 0.1, e.shiver); }
      ARM.forEach((a, i) => armRest(a, i ? aR : aL, ax, ay, az));
      if (e.cover) ARM.forEach((a) => { const c = e.cover; a.g.position.set(a.s * lerp(ax, 0.34, c), lerp(ay, 1.1, c), lerp(az, 0.92, c)); a.g.rotation.set(lerp(0, -0.3, c), 0, a.s * lerp(aL, 3.0, c)); });

      // trick: PEEK-A-BOO
      let flare = e.flare;
      if (trickT >= 0) {
        trickT += dt;
        const T = 2.5, p = trickT / T;
        if (p >= 1) { trickT = -1; } else {
          const tt = trickT;
          if (tt < 0.25) { const q = ease(tt / 0.25); y -= 0.12 * q; sy = 1 - 0.05 * q; }               // a little crouch
          else if (tt < 0.55) { const q = ease((tt - 0.25) / 0.3); y -= 0.12 + 0.14 * q; sy = 0.95; e.cover = q; }  // sinks and hides behind her hands
          else if (tt < 1.15) { e.cover = 1; y -= 0.26 + Math.sin(t * 30) * 0.006; sy = 0.95; rz += 0.05 * Math.sin(t * 5); flare = 0.1; }
          else if (tt < 1.4) { const q = (tt - 1.15) / 0.25; e.cover = 1 - ease(Math.min(1, q * 2)); y += -0.26 + ease(q) * 0.55; sy = 0.95 + 0.17 * ease(q); sx = 1 - 0.07 * ease(q); flare = 0.9 * q; } // BOO! shoots up
          else { const q = Math.min(1, (tt - 1.4) / 1.0); e.cover = 0; y += 0.29 * (1 - ease(q)) * (1 - q); sy = lerp(1.12, 1, ease(q)); sx = lerp(0.93, 1, ease(q)); flare = 0.9 * (1 - q); rz += Math.sin(q * Math.PI * 4) * 0.12 * (1 - q); }
          if (tt >= 0.25 && tt < 1.15) face.hold = e.cover;
          if (tt >= 1.15) face.hold = Math.max(0, 1 - (tt - 1.15) * 8);
          if (tt >= 0.25) ARM.forEach((a, i) => {
            if (tt < 1.15) { const c = e.cover; a.g.position.set(a.s * lerp(0.95, 0.34, c), lerp(0.98, 1.1, c), lerp(0.16, 0.92, c)); a.g.rotation.set(lerp(0, -0.3, c), 0, a.s * lerp(0.5, 3.0, c)); }
            else { const q = Math.min(1, (tt - 1.15) / 0.25); const o = tt < 1.9 ? 2.7 + Math.sin(t * 14) * 0.15 : lerp(2.7, 0.5, ease(Math.min(1, (tt - 1.9) / 0.5))); armRest(a, lerp(3.0, o, ease(q)), lerp(0.34, 0.98, ease(q)), lerp(1.1, 1.0, ease(q)), lerp(0.92, 0.16, ease(q))); }
          });
        }
      } else if (!e.cover) { /* nothing */ }
      if (trickT < 0 && !e.cover && !idler.running) face.hold = 0;

      bodyG.position.set(x, y, 0);
      bodyG.rotation.z = rz;
      bodyG.scale.set(sx, sy, sx);
      root.rotation.y = e.spin;
      // shadow: shrinks and fades as she floats up
      const lift = (y - 0.1) / 0.6;
      shadow.scale.setScalar(2.1 - 0.5 * lift); shadow.material.opacity = 1 - 0.35 * lift; shadow.position.x = x * 0.9;
      aura.material.opacity = 0.85 + Math.sin(t * 1.3) * 0.15 * M; aura.position.y = 1.45 + y;

      // hem ripple: slow and soft when calm, big when she is happy or doing something
      const ampT = (sleepy ? 0.1 : hungry ? 0.14 : happy ? 0.27 : 0.2) + flare * 0.12;
      e.amp = lerp(e.amp, ampT, Math.min(1, dt * 6));
      e.ph += dt * ((sleepy ? 0.8 : 1.5) + (happy ? 2.2 : 0) + flare * 4) * (0.4 + 0.6 * M);
      B.ripple(e.amp, e.ph, 5);
      if ((nrm++ % 3) === 0) B.fixNormals();
      // tail and wisp (the wisp makes room when she wears something on her head)
      wisp[0].visible = headAnchor.children.length === 0;
      const sp = happy ? 8 : 1.6;
      tail.forEach((j, i) => { j.rotation.y = Math.sin(t * sp - i * 0.8) * (happy ? 0.5 : 0.25) * M * (0.6 + i * 0.4); });
      wisp.forEach((j, i) => { j.rotation.z = (i ? -0.8 : -0.12) + Math.sin(t * 2.1 - i * 0.7) * 0.18 * M + (s.mood === "curious" ? 0.2 : 0) + (sleepy ? -0.5 : 0); });
      glow.scale.set(0.5, 0.42 + Math.sin(t * 2.2) * 0.015 * M, 0.14);
    },
    trick(fx) {
      if (trickT >= 0) return;
      trickT = 0;
      fx.squash(-0.5);
      fx.later(1.15, () => {
        fx.hop(1.1); fx.squash(0.7);
        face.flash();
        fx.emit("boo", fx.at(1.0, 2.0, 1.0), 1, { spread: 0.02, up: 0.3, size: 0.95, life: 1.4, gravity: 0.5 });
        fx.emit("spark", fx.at(0, 1.9, 0.9), 5, { spread: 1.2, up: 1.4 });
        fx.emit("ghost", fx.at(0, 1.5, 0.9), 3, { spread: 1.1, up: 1.1, size: 0.4, life: 1.6, gravity: -0.4 });
      });
      fx.later(1.7, () => fx.emit("heart", fx.at(0, 2.0, 0.8), 2));
      return 2.6;
    },
    idleNames: ["drift", "twirl", "shy", "shiver", "wave"],
    playIdle: (n) => idler.force(n),
  };
}


export const PET_BUILDERS = { bun: buildBun, mimi: buildMimi, boo: buildBoo };
