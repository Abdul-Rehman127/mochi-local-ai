// 3D worlds: toon props that live in the same three.js scene as the pet.
// createWorld(id) -> { group, parts, layout(aspect), setTime(name), react(kind), update(dt,t), env, dispose() }
import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";
import { TAU, col, lerpC, canvasTex, glow, mesh, flat, disposeGroup, mergeStatic } from "./worldkit.js";
import { buildMochi, buildBun } from "./world-meadow.js";

// one camera for every decorated room (the pet is a little smaller so there is room around it)
export const WORLD_CAM = { y: 1.4, z: 8.4, look: 1.1 };
export const INDOOR = new Set(["mimi", "boo"]);

// ------------------------------------------------------------------ Mimi: the sunny window room
const MIMI_TIMES = {
  morning: { wall: "#ffe9cf", floor: "#f1c796", sky: ["#ffd9b8", "#fff1dc"], beam: "#ffd9a0", beamA: 0.55, moon: 0 },
  day:     { wall: "#fff0da", floor: "#f4cf9f", sky: ["#8fd0ff", "#e4f6ff"], beam: "#fff2b8", beamA: 0.62, moon: 0 },
  evening: { wall: "#ffd5b4", floor: "#e9b283", sky: ["#ff9f78", "#ffd7a8"], beam: "#ffb070", beamA: 0.5, moon: 0 },
  night:   { wall: "#6a5a8c", floor: "#4f4270", sky: ["#1d2150", "#4a3f86"], beam: "#9db4ff", beamA: 0.3, moon: 1 },
};

function buildMimi() {
  const g = new THREE.Group();
  const parts = {};
  const WALL_Z = -3.4;

  // wallpaper: soft stripes + tiny hearts, wainscot at the bottom
  parts.wallTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,170,150,.16)";
    for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 32, h);
    c.fillStyle = "rgba(255,120,150,.28)";
    for (let y = 40; y < h; y += 96) for (let x = 32 + ((y / 96) % 2) * 32; x < w; x += 64) { c.beginPath(); c.arc(x - 3, y, 3.6, 0, TAU); c.arc(x + 3, y, 3.6, 0, TAU); c.moveTo(x - 7, y + 2); c.lineTo(x, y + 11); c.lineTo(x + 7, y + 2); c.fill(); }
  }, { repeat: [5, 2] });
  parts.wall = flat(new THREE.PlaneGeometry(18, 7.6), parts.wallTex, { parent: g, pos: [0, 2.9, WALL_Z] });
  parts.floorTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(150,90,40,.35)"; c.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
    c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) for (const o of [0.3, 0.8]) { const x = ((o + i * 0.37) % 1) * w; c.beginPath(); c.moveTo(x, i * 64); c.lineTo(x, i * 64 + 64); c.stroke(); }
    c.fillStyle = "rgba(150,90,40,.08)";
    for (let i = 0; i < 4; i++) c.fillRect(0, i * 64 + 4, w, 14);
  }, { repeat: [5, 3] });
  parts.floor = flat(new THREE.PlaneGeometry(18, 9), parts.floorTex, { parent: g, pos: [0, 0, WALL_Z + 4.5], rot: [-Math.PI / 2, 0, 0] });
  // baseboard
  mesh(new THREE.BoxGeometry(18, 0.34, 0.1), "#fff7ea", { line: "#c99a6a", thick: 0.006, parent: g, pos: [0, 0.17, WALL_Z + 0.05] });

  // ---- window with sky texture that scrolls (clouds), frame, cross, curtains, sill + plant
  const win = new THREE.Group();
  g.add(win);
  parts.win = win;
  parts.skyTex = canvasTex(512, 256, () => {}, { repeat: [0.5, 1] });
  parts.skyCanvas = parts.skyTex.image;
  parts.skyTex.wrapS = THREE.RepeatWrapping;
  parts.skyMat = new THREE.MeshBasicMaterial({ map: parts.skyTex });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), parts.skyMat); glass.position.z = 0.02; win.add(glass);
  const FR = "#fffaf0", FL = "#d8b48a";
  for (const [w, h, x, y] of [[1.95, 0.14, 0, 1.12], [1.95, 0.14, 0, -1.12], [0.14, 2.3, -0.9, 0], [0.14, 2.3, 0.9, 0], [0.09, 2.1, 0, 0], [1.7, 0.09, 0, 0.1]])
    mesh(new THREE.BoxGeometry(w, h, 0.16), FR, { line: FL, thick: 0.006, parent: win, pos: [x, y, 0.06] });
  mesh(new THREE.BoxGeometry(2.3, 0.1, 0.42), FR, { line: FL, thick: 0.006, parent: win, pos: [0, -1.22, 0.2] });
  win.position.set(-2.3, 2.15, WALL_Z + 0.04);

  // curtains: wavy planes, tied back
  parts.curtains = [-1, 1].map((s) => {
    const geo = new THREE.PlaneGeometry(0.62, 2.9, 10, 14);
    const m = mesh(geo, "#ff9aa8", { line: "#c85a74", thick: 0.006, parent: win, pos: [s * 1.2, 0.1, 0.18] });
    m.material = new THREE.MeshToonMaterial({ color: "#ff9aa8", gradientMap: toonMat("#fff").gradientMap, side: THREE.DoubleSide });
    m.children.forEach((o) => (o.visible = false));
    m.userData = { rest: new Float32Array(geo.attributes.position.array), s };
    return m;
  });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), "#ffe27a", { line: null, parent: win, pos: [s * 1.05, -0.35, 0.26] });

  // sill plant (succulent)
  const plant = new THREE.Group(); plant.position.set(0.55, -1.2, 0.34); win.add(plant);
  mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.2, 14), "#e58a5c", { line: "#a85a33", thick: 0.008, parent: plant, pos: [0, 0.1, 0] });
  parts.leaves = [0, 1, 2, 3, 4, 5].map((i) => { const l = mesh(new THREE.SphereGeometry(0.1, 10, 8), "#7ed67e", { line: "#3f9f55", thick: 0.008, parent: plant, pos: [Math.cos(i * 1.05) * 0.08, 0.28, Math.sin(i * 1.05) * 0.08], scl: [0.55, 1.9, 0.55] }); l.rotation.set(Math.sin(i * 1.05) * 0.5, 0, -Math.cos(i * 1.05) * 0.5); return l; });

  // sun/moon light patch on the floor: shows the window cross, soft and warm
  parts.patchTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
    const grd = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.62); grd.addColorStop(0, "#fff"); grd.addColorStop(1, "#888");
    c.fillStyle = grd;
    c.filter = "blur(5px)";
    for (const [x, y] of [[26, 26], [136, 26], [26, 136], [136, 136]]) { c.beginPath(); c.roundRect(x, y, 94, 94, 10); c.fill(); }
  });
  parts.patch = flat(new THREE.PlaneGeometry(2.6, 2.6), parts.patchTex, { color: "#fff2b8", additive: true, opacity: 1, parent: g, pos: [-0.6, 0.012, 0.55], rot: [-Math.PI / 2, 0, 0.18] });
  parts.patch.material.opacity = 0.6;
  // slanted shaft in the air (very soft)
  const shaftTex = canvasTex(64, 128, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, "rgba(255,255,255,.55)"); l.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = l; c.fillRect(0, 0, w, h); });
  parts.shaft = flat(new THREE.PlaneGeometry(1.9, 4.2), shaftTex, { color: "#fff2b8", additive: true, parent: g, pos: [-1.3, 1.6, -1.8], rot: [0.0, 0.0, -0.62] });
  parts.shaft.material.opacity = 0.22;

  // dust motes (one Points object)
  const N = 34, pos = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) { seed.push([Math.random() * TAU, 0.2 + Math.random() * 0.5, Math.random()]); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  parts.motes = new THREE.Points(pg, new THREE.PointsMaterial({ map: glow(32), color: "#fff6c9", size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  parts.motes.userData.seed = seed; parts.motes.frustumCulled = false; g.add(parts.motes);

  // rug under the pet
  parts.rug = flat(new THREE.CircleGeometry(1.9, 40), canvasTex(256, 256, (c, w, h) => {
    for (const [r, col_] of [[124, "#e98aa8"], [104, "#ffd6e2"], [84, "#ffb0c6"], [64, "#fff0f4"], [40, "#ffc2d4"]]) { c.fillStyle = col_; c.beginPath(); c.arc(w / 2, h / 2, r, 0, TAU); c.fill(); }
  }), { parent: g, pos: [0, 0.004, 0.15], rot: [-Math.PI / 2, 0, 0] });
  parts.rug.scale.set(1, 0.62, 1); parts.rug.rotation.z = 0;

  // cushion bed (right front)
  const bed = new THREE.Group(); bed.position.set(2.15, 0, 0.5); g.add(bed); parts.bed = bed;
  mesh(new THREE.SphereGeometry(0.62, 28, 16), "#ff9cb6", { line: "#c85a74", parent: bed, pos: [0, 0.2, 0], scl: [1, 0.36, 0.82] });
  mesh(new THREE.TorusGeometry(0.5, 0.17, 12, 28), "#ffb3c8", { line: "#c85a74", parent: bed, pos: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0], scl: [1, 0.82, 1] });
  mesh(new THREE.SphereGeometry(0.06, 10, 8), "#ffe27a", { line: null, parent: bed, pos: [0, 0.33, 0] });

  // yarn ball + thread (left front)
  const yarn = new THREE.Group(); yarn.position.set(-1.75, 0.24, 1.15); g.add(yarn); parts.yarn = yarn;
  const yb = mesh(new THREE.SphereGeometry(0.24, 24, 18), "#ff8aa8", { line: "#c9446a", parent: yarn });
  for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.245, 0.012, 6, 28), "#ff5c86", { line: null, parent: yb, rot: [i * 0.7, i * 0.5, 0] });
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, -0.2, 0.05), new THREE.Vector3(0.55, -0.22, 0.25), new THREE.Vector3(0.9, -0.22, 0.0), new THREE.Vector3(1.2, -0.22, 0.2)]);
  mesh(new THREE.TubeGeometry(curve, 24, 0.022, 6), "#ff8aa8", { line: null, parent: yarn });
  parts.yarnBase = yarn.position.clone(); parts.yarnV = 0; parts.yarnX = 0;

  // cardboard box (right back), open flaps + a fish toy
  const box = new THREE.Group(); box.position.set(2.7, 0, -1.4); box.rotation.y = -0.35; g.add(box); parts.box = box;
  const CB = "#e0b27a", CL = "#a8743a";
  for (const [w, h, d, x, y, z] of [[1.0, 0.04, 0.8, 0, 0.02, 0], [1.0, 0.5, 0.04, 0, 0.27, 0.4], [1.0, 0.5, 0.04, 0, 0.27, -0.4], [0.04, 0.5, 0.8, 0.5, 0.27, 0], [0.04, 0.5, 0.8, -0.5, 0.27, 0]])
    mesh(new THREE.BoxGeometry(w, h, d), CB, { line: CL, thick: 0.007, parent: box, pos: [x, y, z] });
  parts.flaps = [-1, 1].map((s) => { const f = new THREE.Group(); f.position.set(0, 0.52, s * 0.4); box.add(f); mesh(new THREE.BoxGeometry(1.0, 0.03, 0.4), "#ebc48e", { line: CL, thick: 0.007, parent: f, pos: [0, 0.0, s * 0.2] }); f.rotation.x = -s * 0.7; return f; });

  // wall decor: paw clock with swinging tail, two frames, little shelf with a fish bowl
  const clock = new THREE.Group(); clock.position.set(0.7, 3.55, WALL_Z + 0.06); g.add(clock);
  mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 28), "#fff7ea", { line: "#c99a6a", parent: clock, rot: [Math.PI / 2, 0, 0] });
  mesh(new THREE.CircleGeometry(0.3, 24), "#ffe9c2", { line: null, parent: clock, pos: [0, 0, 0.05] });
  parts.hand = mesh(new THREE.BoxGeometry(0.03, 0.22, 0.02), "#7a4a33", { line: null, parent: clock, pos: [0, 0, 0.07] });
  parts.hand.geometry.translate(0, 0.09, 0);
  parts.tail = new THREE.Group(); parts.tail.position.set(0, -0.4, 0.02); clock.add(parts.tail);
  mesh(new THREE.CapsuleGeometry(0.035, 0.5, 4, 8), "#ff9a4a", { line: "#a85a33", thick: 0.006, parent: parts.tail, pos: [0, -0.28, 0] });
  mesh(new THREE.SphereGeometry(0.1, 12, 10), "#ffd0a0", { line: "#a85a33", thick: 0.006, parent: parts.tail, pos: [0, -0.6, 0] });
  for (const [x, y, c, ww, hh] of [[1.7, 3.0, "#cfeaff", 0.6, 0.76], [2.5, 3.5, "#ffd6e2", 0.5, 0.5]]) {
    mesh(new THREE.BoxGeometry(ww + 0.12, hh + 0.12, 0.06), "#fff7ea", { line: "#c99a6a", thick: 0.006, parent: g, pos: [x, y, WALL_Z + 0.05] });
    mesh(new THREE.PlaneGeometry(ww, hh), c, { line: null, parent: g, pos: [x, y, WALL_Z + 0.09] });
  }
  // fish silhouette in the first frame
  const fish = mesh(new THREE.SphereGeometry(0.12, 12, 8), "#ff9a6a", { line: null, parent: g, pos: [1.68, 3.0, WALL_Z + 0.12], scl: [1.6, 1, 0.3] });
  mesh(new THREE.ConeGeometry(0.08, 0.14, 3), "#ff9a6a", { line: null, parent: fish, pos: [0.09, 0, 0], rot: [0, 0, -Math.PI / 2] });

  // ---- layout + animation
  const env = { sky: new THREE.Color(), tmpA: new THREE.Color(), tmpB: new THREE.Color() };
  let tod = "day", todK = 1, todFrom = null, scrollT = 0, beamPhase = 0, bumpYarn = 0, flutter = 0, meow = 0, nightFlip = 0;

  function paintSky(t) {
    const c = parts.skyCanvas.getContext("2d");
    const grd = c.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, t.sky[0]); grd.addColorStop(1, t.sky[1]);
    c.fillStyle = grd; c.fillRect(0, 0, 512, 256);
    if (t.moon) {
      c.fillStyle = "#fff"; for (let i = 0; i < 26; i++) { c.globalAlpha = 0.5 + 0.5 * ((i * 37) % 10) / 10; c.beginPath(); c.arc((i * 97) % 512, (i * 53) % 150, 1.2 + (i % 3) * 0.5, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.fillStyle = "#fff6c8"; c.beginPath(); c.arc(128, 70, 26, 0, TAU); c.fill();
      c.fillStyle = t.sky[1]; c.beginPath(); c.arc(140, 64, 22, 0, TAU); c.fill();
      c.fillStyle = "#fff6c8"; c.beginPath(); c.arc(384, 90, 26, 0, TAU); c.fill(); c.fillStyle = t.sky[1]; c.beginPath(); c.arc(396, 84, 22, 0, TAU); c.fill();
    } else {
      c.fillStyle = "rgba(255,255,255,.85)";
      for (const [x, y, s] of [[70, 80, 1], [330, 60, 1.25], [190, 150, 0.8], [440, 140, 0.9]]) for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 28], [52, 2, 20], [20, 8, 22]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); c.fill(); }
    }
    // tree silhouette bottom for depth
    c.fillStyle = t.moon ? "#2a2a5c" : "rgba(120,190,120,.9)";
    c.beginPath(); c.moveTo(0, 256); for (let x = 0; x <= 512; x += 16) c.lineTo(x, 230 + Math.sin(x * 0.03) * 8 + Math.sin(x * 0.11) * 4); c.lineTo(512, 256); c.fill();
    parts.skyTex.needsUpdate = true;
  }

  const api = {
    group: g, parts,
    layout(aspect) {
      const half = Math.tan((14 * Math.PI) / 180) * (WORLD_CAM.z - WALL_Z) * aspect; // half width visible at the wall
      const wx = -Math.min(2.4, Math.max(1.35, half * 0.7));
      win.position.x = wx;
      parts.patch.position.x = wx + 1.5; parts.shaft.position.x = wx + 0.9;
      const bx = Math.min(2.5, Math.max(1.5, half * 0.62));
      parts.bed.position.x = bx; parts.box.position.x = bx + 0.55;
    },
    setTime(name) {
      const t = MIMI_TIMES[name] || MIMI_TIMES.day; tod = name;
      parts.wall.material.color.set(t.wall === "#6a5a8c" ? "#8c7bb4" : "#fff");
      parts.wallTint = t;
      parts.wall.material.color.set(t.wall);
      parts.floor.material.color.set(t.floor);
      parts.patch.material.color.set(t.beam); parts.patchA = t.beamA;
      parts.shaft.material.color.set(t.beam);
      paintSky(t);
      parts.motes.material.color.set(t.moon ? "#bcd0ff" : "#fff6c9");
      api.env = name === "night" ? { hemi: 0xb8b0ff, ground: 0x7a6aa8, key: 0xa8b8ff, keyI: 1.5, hemiI: 1.2 } : name === "evening" ? { hemi: 0xffe3c8, ground: 0xf0a070, key: 0xffc890, keyI: 2.2, hemiI: 1.5 } : { hemi: 0xfff6e6, ground: 0xffd0a0, key: 0xffecc0, keyI: 2.4, hemiI: 1.6 };
    },
    react(kind) {
      if (kind === "pounce" || kind === "boop") { parts.yarnV = 3.2; bumpYarn = 1; }
      if (kind === "giggle" || kind === "tickle") flutter = 1;
      if (kind === "meow" || kind === "talk") meow = 1;
    },
    update(dt, t, st = {}) {
      scrollT += dt * 0.004; parts.skyTex.offset.x = scrollT % 1;
      beamPhase += dt;
      parts.patch.material.opacity = (parts.patchA ?? 0.6) * (0.85 + 0.15 * Math.sin(beamPhase * 0.7)) * (0.8 + 0.2 * Math.sin(beamPhase * 0.23));
      parts.shaft.material.opacity = (parts.patchA ?? 0.6) * 0.34 * (0.8 + 0.2 * Math.sin(beamPhase * 0.5));
      flutter = Math.max(0, flutter - dt * 0.6); meow = Math.max(0, meow - dt * 1.4);
      // curtains breathe
      for (const c of parts.curtains) {
        const p = c.geometry.attributes.position, r = c.userData.rest, s = c.userData.s;
        for (let i = 0; i < p.count; i++) {
          const y = r[i * 3 + 1], x = r[i * 3];
          const fold = Math.sin((x + s * 0.3) * 14) * 0.035;
          const sway = (Math.sin(t * 0.9 + y * 0.8) * 0.02 + (flutter + meow * 0.5) * Math.sin(t * 7 + y * 2) * 0.05) * (1 - (y + 1.45) / 2.9 * 0.3);
          const tie = -Math.exp(-((y + 0.4) * (y + 0.4)) * 1.6) * 0.16 * s * -1;
          p.setXYZ(i, x + tie + sway * s * -1, y, fold + Math.max(0, sway) * 0.5);
        }
        p.needsUpdate = true; c.geometry.computeVertexNormals();
      }
      parts.leaves.forEach((l, i) => (l.rotation.z = -Math.cos(i * 1.05) * 0.5 + Math.sin(t * 1.4 + i) * 0.04 + flutter * Math.sin(t * 12 + i) * 0.06));
      // clock: tail pendulum + hand
      parts.tail.rotation.z = Math.sin(t * 2.4) * 0.35; parts.hand.rotation.z = -t * 0.1;
      // yarn rolls and settles
      parts.yarnX += parts.yarnV * dt; parts.yarnV *= 1 - Math.min(1, dt * 2.6);
      if (Math.abs(parts.yarnX) > 0.0) parts.yarnX += (0 - parts.yarnX) * Math.min(1, dt * 0.35) * (Math.abs(parts.yarnV) < 0.05 ? 1 : 0);
      parts.yarn.position.x = parts.yarnBase.x + parts.yarnX; parts.yarn.children[0].rotation.z = -parts.yarnX * 4.2;
      parts.yarn.position.y = parts.yarnBase.y + Math.abs(Math.sin(parts.yarnX * 6)) * 0.04 * Math.min(1, Math.abs(parts.yarnV));
      // box flaps wiggle when she is excited
      parts.flaps.forEach((f, i) => (f.rotation.x = (i ? 1 : -1) * (-0.7 + Math.sin(t * 1.3 + i) * 0.03 + flutter * 0.2 * Math.sin(t * 9))));
      // motes drift inside the shaft
      const arr = parts.motes.geometry.attributes.position.array, sd = parts.motes.userData.seed;
      const wx = win.position.x;
      for (let i = 0; i < sd.length; i++) {
        const [ph, sp, k] = sd[i]; const u = (k + t * 0.02 * sp) % 1;
        arr[i * 3] = wx + 0.4 + u * 2.6 + Math.sin(t * sp + ph) * 0.18;
        arr[i * 3 + 1] = 2.7 - u * 2.4 + Math.sin(t * sp * 1.3 + ph * 2) * 0.12;
        arr[i * 3 + 2] = -2.4 + u * 2.6 + Math.cos(t * sp + ph) * 0.15;
      }
      parts.motes.geometry.attributes.position.needsUpdate = true;
    },
  };
  { const anim = [parts.curtains, parts.leaves, parts.patch, parts.shaft, parts.motes, parts.yarn, parts.hand, parts.tail, parts.flaps];
    mergeStatic(g, [...anim, win, parts.bed, parts.box]);
    for (const grp of [win, parts.bed, parts.box]) mergeStatic(grp, anim); }
  api.setTime("day");
  return api;
}


// ------------------------------------------------------------------ Boo: the lantern attic (brightest at night)
const BOO_TIMES = {
  morning: { wall: "#cdbfee", floor: "#9a86c4", sky: ["#c9b8f0", "#fbe3f0"], lamp: 0.55, moon: 0 },
  day:     { wall: "#c4b8ec", floor: "#8f7cc0", sky: ["#a9c4f2", "#eaf2ff"], lamp: 0.45, moon: 0 },
  evening: { wall: "#a58ad0", floor: "#7c68ae", sky: ["#ff9fb0", "#ffd0a0"], lamp: 0.8, moon: 0 },
  night:   { wall: "#5c4a9a", floor: "#4a3a82", sky: ["#171a4a", "#4c3d90"], lamp: 1, moon: 1 },
};
function buildBoo() {
  const g = new THREE.Group(), parts = {}, WALL_Z = -3.4;
  parts.wall = flat(new THREE.PlaneGeometry(18, 7.6), canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(60,30,110,.22)"; c.lineWidth = 3;           // vertical wooden boards
    for (let x = 0; x < w; x += 85) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = "rgba(255,255,255,.35)";                              // tiny stars/moons stencilled on the boards
    for (let i = 0; i < 14; i++) { c.beginPath(); c.arc((i * 151) % 512, (i * 83) % 512, 3, 0, TAU); c.fill(); }
  }, { repeat: [4, 2] }), { parent: g, pos: [0, 2.9, WALL_Z] });
  parts.floor = flat(new THREE.PlaneGeometry(18, 9), canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(40,20,80,.4)"; c.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
  }, { repeat: [5, 3] }), { parent: g, pos: [0, 0, WALL_Z + 4.5], rot: [-Math.PI / 2, 0, 0] });
  // roof beams
  for (const x of [-4.5, 4.5]) mesh(new THREE.BoxGeometry(0.4, 7.6, 0.3), "#7a5a8a", { line: "#3f2a5a", thick: 0.006, parent: g, pos: [x, 2.9, WALL_Z + 0.2] });
  mesh(new THREE.BoxGeometry(18, 0.32, 0.3), "#7a5a8a", { line: "#3f2a5a", thick: 0.006, parent: g, pos: [0, 4.9, WALL_Z + 0.2] });
  // round moon window
  const win = new THREE.Group(); g.add(win); parts.win = win;
  parts.skyTex = canvasTex(256, 256, () => {}); parts.skyCanvas = parts.skyTex.image;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), new THREE.MeshBasicMaterial({ map: parts.skyTex })); glass.position.z = 0.02; win.add(glass);
  mesh(new THREE.TorusGeometry(0.98, 0.09, 10, 40), "#e9d6a8", { line: "#8a6a3a", thick: 0.008, parent: win, pos: [0, 0, 0.06] });
  mesh(new THREE.BoxGeometry(1.9, 0.07, 0.08), "#e9d6a8", { line: "#8a6a3a", thick: 0.005, parent: win, pos: [0, 0, 0.08] });
  mesh(new THREE.BoxGeometry(0.07, 1.9, 0.08), "#e9d6a8", { line: "#8a6a3a", thick: 0.005, parent: win, pos: [0, 0, 0.08] });
  win.position.set(2.2, 3.1, WALL_Z + 0.05);
  parts.moonbeam = flat(new THREE.PlaneGeometry(2.6, 2.6), glow(128), { color: "#cfd8ff", additive: true, parent: g, pos: [1.6, 0.012, 0.2], rot: [-Math.PI / 2, 0, 0.3] });
  parts.moonbeam.scale.set(1.0, 0.6, 1);
  // bunting on the beams
  const flags = [];
  const cols = ["#ff9ec1", "#ffe27a", "#9fe0c0", "#b9a6ff"];
  for (let i = 0; i < 9; i++) { const x = -3.6 + i * 0.9, y = 4.45 - Math.sin((i / 8) * Math.PI) * -0.0 - Math.sin((i / 8) * Math.PI) * 0.45; const f = new THREE.Group(); f.position.set(x, y, WALL_Z + 0.5); g.add(f); const t = mesh(new THREE.ConeGeometry(0.2, 0.36, 3), cols[i % 4], { line: null, parent: f, pos: [0, -0.18, 0], rot: [0, 0, Math.PI] }); flags.push(f); }
  parts.flags = flags;
  // floating candles: wax cylinder, flame sprite, glow halo; bob + drift
  const flameTex = glow(64, [[0, "rgba(255,255,230,1)"], [0.3, "rgba(255,200,90,.95)"], [0.7, "rgba(255,140,40,.35)"], [1, "rgba(255,120,30,0)"]]);
  const haloTex = glow(128, [[0, "rgba(255,200,120,.55)"], [1, "rgba(255,160,80,0)"]]);
  parts.candles = [[-2.0, 2.5, -1.2], [-0.9, 3.4, -2.2], [1.4, 2.2, -1.6], [2.9, 1.5, -0.4]].map(([x, y, z], i) => {
    const c = new THREE.Group(); c.position.set(x, y, z); g.add(c);
    mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.34 + (i % 2) * 0.1, 14), "#fff4dc", { line: "#b89a7a", thick: 0.007, parent: c });
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), "#4a3a3a", { line: null, parent: c, pos: [0, 0.22, 0] });
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); fl.scale.set(0.2, 0.3, 1); fl.position.y = 0.38; c.add(fl);
    const ha = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); ha.scale.set(1.5, 1.5, 1); ha.position.y = 0.4; c.add(ha);
    c.userData = { x, y, z, fl, ha, ph: i * 1.7 }; return c;
  });
  // hanging lanterns
  parts.lanterns = [[-3.2, 3.6], [0.3, 4.0]].map(([x, y], i) => {
    const l = new THREE.Group(); l.position.set(x, y, WALL_Z + 0.7); g.add(l);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 4), "#3f2a5a", { line: null, parent: l, pos: [0, 0.5, 0] });
    mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.08, 10), "#6a4a8a", { line: "#3f2a5a", thick: 0.006, parent: l, pos: [0, 0.2, 0] });
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 10), "#ffd98a", { line: "#c98a24", thick: 0.007, parent: l, pos: [0, 0, 0] });
    mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.06, 10), "#6a4a8a", { line: "#3f2a5a", thick: 0.006, parent: l, pos: [0, -0.2, 0] });
    const ha = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); ha.scale.set(2.2, 2.2, 1); l.add(ha); l.userData = { ha, ph: i * 2.3 };
    return l;
  });
  // book stack + teacup (left), pumpkin + glow mushrooms (right)
  const books = new THREE.Group(); books.position.set(-2.4, 0, 0.5); g.add(books);
  [["#ff9ec1", 0.9], ["#9fe0c0", 0.75], ["#ffe27a", 0.6]].forEach(([c, w], i) => mesh(new THREE.BoxGeometry(w, 0.16, 0.55), c, { line: "#5a3a7a", thick: 0.007, parent: books, pos: [i % 2 * 0.04, 0.08 + i * 0.17, 0], rot: [0, i * 0.18 - 0.2, 0] }));
  parts.cup = new THREE.Group(); parts.cup.position.set(-2.35, 0.58, 0.5); g.add(parts.cup);
  mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.17, 14), "#fff", { line: "#8a6aa8", thick: 0.007, parent: parts.cup });
  mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12), "#fff", { line: null, parent: parts.cup, pos: [0.19, 0, 0] });
  parts.steam = [0, 1, 2].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: "#fff", opacity: 0.3, transparent: true, depthWrite: false })); s.scale.setScalar(0.22); parts.cup.add(s); return s; });
  const pk = new THREE.Group(); pk.position.set(2.5, 0.3, 0.5); g.add(pk); parts.pumpkin = pk;
  mesh(new THREE.SphereGeometry(0.42, 22, 16), "#ffa24a", { line: "#b8601a", parent: pk, scl: [1.15, 0.85, 1] });
  mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.16, 8), "#6fcf7f", { line: "#3f9f55", thick: 0.006, parent: pk, pos: [0, 0.38, 0] });
  mesh(new THREE.SphereGeometry(0.035, 8, 6), "#fff4c0", { line: null, parent: pk, pos: [-0.14, 0.05, 0.4], scl: [1.4, 1.8, 0.5] });
  mesh(new THREE.SphereGeometry(0.035, 8, 6), "#fff4c0", { line: null, parent: pk, pos: [0.14, 0.05, 0.4], scl: [1.4, 1.8, 0.5] });
  parts.mush = [[1.9, 0.3], [2.2, 1.1], [-3.1, 1.3]].map(([x, z], i) => { const m = new THREE.Group(); m.position.set(x, 0, z); g.add(m); mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 8), "#fff", { line: null, parent: m, pos: [0, 0.12, 0] }); const cap = mesh(new THREE.SphereGeometry(0.17, 14, 8, 0, TAU, 0, Math.PI / 2), "#7fe8d0", { line: "#2f9a86", thick: 0.007, parent: m, pos: [0, 0.24, 0] }); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: "#7fffe0", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); h.scale.setScalar(0.9); h.position.y = 0.25; m.add(h); m.userData = { h, ph: i }; return m; });
  // rug + sheet-covered chair (ghost furniture, sweet)
  parts.rug = flat(new THREE.CircleGeometry(1.9, 40), canvasTex(256, 256, (c, w, h) => { for (const [r, k] of [[124, "#8a6ac0"], [104, "#c9b6f5"], [84, "#a690e0"], [64, "#e6dcff"], [40, "#c9b6f5"]]) { c.fillStyle = k; c.beginPath(); c.arc(w / 2, h / 2, r, 0, TAU); c.fill(); } }), { parent: g, pos: [0, 0.004, 0.15], rot: [-Math.PI / 2, 0, 0] });
  parts.rug.scale.set(1, 0.62, 1);
  // fireflies (Points)
  const N = 26; const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  parts.flies = new THREE.Points(fg, new THREE.PointsMaterial({ map: glow(32, [[0, "rgba(255,255,200,1)"], [0.4, "rgba(220,255,120,.7)"], [1, "rgba(200,255,100,0)"]]), size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#e8ff9a" }));
  parts.flies.frustumCulled = false; parts.flies.userData.seed = Array.from({ length: N }, () => [Math.random() * TAU, 0.3 + Math.random() * 0.7, Math.random() * TAU, Math.random()]); g.add(parts.flies);
  let lamp = 1, blow = 0, swirl = 0, laugh = 0;
  const api = {
    group: g, parts,
    layout(aspect) { const half = Math.tan((14 * Math.PI) / 180) * (WORLD_CAM.z + 3.4) * aspect; win.position.x = Math.min(2.6, Math.max(1.3, half * 0.62)); parts.moonbeam.position.x = win.position.x - 0.6; },
    setTime(name) {
      const t = BOO_TIMES[name] || BOO_TIMES.day; lamp = t.lamp;
      parts.wall.material.color.set(t.wall); parts.floor.material.color.set(t.floor); parts.moonbeam.material.opacity = 0.2 + 0.4 * (t.moon ? 1 : 0.4);
      const c = parts.skyCanvas.getContext("2d"), gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, t.sky[0]); gr.addColorStop(1, t.sky[1]); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
      if (t.moon) { c.fillStyle = "#fffbe0"; c.beginPath(); c.arc(128, 120, 62, 0, TAU); c.fill(); c.fillStyle = "rgba(200,190,150,.35)"; for (const [x, y, r] of [[108, 100, 12], [146, 140, 9], [120, 150, 6]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.fillStyle = "#fff"; for (let i = 0; i < 18; i++) { c.beginPath(); c.arc((i * 97) % 256, (i * 61) % 100, 1.4, 0, TAU); c.fill(); } }
      else { c.fillStyle = "rgba(255,255,255,.8)"; for (const [x, y] of [[60, 90], [170, 150]]) for (const [dx, r] of [[0, 20], [22, 26], [46, 18]]) { c.beginPath(); c.arc(x + dx, y, r, 0, TAU); c.fill(); } }
      parts.skyTex.needsUpdate = true;
      api.env = name === "night" ? { hemi: 0xd8d0ff, ground: 0xa890f0, key: 0xfff0d0, keyI: 2.0, hemiI: 1.5 } : { hemi: 0xece6ff, ground: 0xc4b0f0, key: 0xfff6e4, keyI: 2.3, hemiI: 1.7 };
    },
    react(kind) { if (kind === "boo") blow = 1; if (kind === "giggle" || kind === "tickle") laugh = 1; if (kind === "wave" || kind === "boop") swirl = 1; },
    update(dt, t) {
      blow = Math.max(0, blow - dt * 0.9); swirl = Math.max(0, swirl - dt * 0.5); laugh = Math.max(0, laugh - dt * 0.6);
      const on = lamp * (1 - Math.min(1, blow * 3.2 > 1 ? 1 : 0) * Math.min(1, blow * 2));      // boo! blows the flames out, they relight
      parts.candles.forEach((c) => { const u = c.userData; c.position.y = u.y + Math.sin(t * 1.1 + u.ph) * 0.1 + laugh * Math.sin(t * 9 + u.ph) * 0.05; c.position.x = u.x + Math.sin(t * 0.6 + u.ph) * 0.08; const fk = (0.9 + 0.1 * Math.sin(t * 17 + u.ph * 3) + 0.06 * Math.sin(t * 29)) * on; u.fl.scale.set(0.2 * fk, 0.3 * fk, 1); u.fl.material.opacity = Math.min(1, on * 1.3); u.ha.material.opacity = on * (0.7 + 0.3 * Math.sin(t * 5 + u.ph)); });
      parts.lanterns.forEach((l) => { l.rotation.z = Math.sin(t * 0.8 + l.userData.ph) * 0.06 + laugh * Math.sin(t * 8) * 0.08; l.userData.ha.material.opacity = 0.35 * lamp * (0.9 + 0.1 * Math.sin(t * 3 + l.userData.ph)); });
      parts.flags.forEach((f, i) => (f.rotation.z = Math.sin(t * 1.4 + i * 0.7) * 0.08 + laugh * Math.sin(t * 10 + i) * 0.1));
      parts.mush.forEach((m) => (m.userData.h.material.opacity = 0.3 + 0.25 * Math.sin(t * 1.6 + m.userData.ph) + 0.2 * lamp));
      parts.steam.forEach((s, i) => { const u = (t * 0.25 + i / 3) % 1; s.position.set(Math.sin(t + i) * 0.04, 0.12 + u * 0.5, 0); s.material.opacity = 0.35 * (1 - u); s.scale.setScalar(0.12 + u * 0.22); });
      const a = parts.flies.geometry.attributes.position.array, sd = parts.flies.userData.seed;
      for (let i = 0; i < sd.length; i++) { const [p, sp, p2, k] = sd[i]; const R = 1.4 + k * 2.4, cx = 0, a_ = t * 0.25 * sp + p; const pull = swirl * 0.7; a[i * 3] = Math.cos(a_) * R * (1 - pull) + Math.sin(t * 0.7 + p2) * 0.2; a[i * 3 + 1] = 0.6 + k * 2.6 + Math.sin(t * sp * 0.9 + p2) * 0.4 + pull * 0.4; a[i * 3 + 2] = -1.8 + Math.sin(a_) * R * 0.5 * (1 - pull); }
      parts.flies.material.opacity = 1; parts.flies.geometry.attributes.position.needsUpdate = true; parts.flies.material.size = 0.12 + 0.05 * Math.sin(t * 3);
    },
  };
  { const anim = [parts.candles, parts.lanterns, parts.mush, parts.steam, parts.flags, parts.cup, parts.flies, parts.moonbeam];
    mergeStatic(g, [...anim, win]);
    mergeStatic(win, anim); }
  api.setTime("night"); return api;
}

export function createWorld(id) {
  const w = id === "mimi" ? buildMimi() : id === "boo" ? buildBoo() : id === "mochi" ? buildMochi() : id === "bun" ? buildBun() : null;
  if (w) w.dispose = () => disposeGroup(w.group);
  return w;
}
